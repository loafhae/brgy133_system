import { useEffect, useState, useCallback } from 'react';
import {
  Box, Typography, Button, Dialog, DialogTitle,
  DialogContent, DialogActions, TextField, Select,
  MenuItem, FormControl, InputLabel, Switch,
  FormControlLabel, Snackbar, Chip, Stack
} from '@mui/material';
import {
  PersonAdd, CheckCircle, Block, Edit, Delete
} from '@mui/icons-material';
import { DataGrid } from '@mui/x-data-grid';
import api from '../api/client';
import { useAuth } from '../contexts/AuthContext';

const AVAILABLE_ROLES = ['official', 'super_admin', 'resident'];

const EMPTY_FORM = {
  username: '',
  email: '',
  first_name: '',
  last_name: '',
  contact: '',
  password: '',
  confirmPassword: '',
  roles: 'official',
  is_active: true,
};

const getRoles = (user) => {
  const roles = user?.roles ?? user?.role ?? [];

  return Array.isArray(roles)
    ? roles
    : String(roles).split(',').map((role) => role.trim());
};

const isPending = (user) =>
  getRoles(user).includes('official') &&
  (
    user.is_approved === 0 ||
    user.is_approved === false ||
    user.is_approved === '0'
  );

export default function Users() {
  const { user: currentUser } = useAuth();

  const isSuperAdmin = getRoles(currentUser).includes('super_admin');

  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);
  const [editUser, setEditUser] = useState(null);
  const [form, setForm] = useState({ ...EMPTY_FORM });

  const [snack, setSnack] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [approveTarget, setApproveTarget] = useState(null);
  const [approving, setApproving] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');

  // LOAD USERS
  const fetchUsers = useCallback(async () => {
    setLoading(true);

    try {
      const { data } = await api.get('/users');
      setUsers(data);
    } catch (err) {
      setSnack('Error loading users');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  // APPROVE OFFICIAL ACCOUNT
  const handleApprove = async () => {
    if (!isSuperAdmin || !approveTarget || approving) return;

    if (!isPending(approveTarget)) {
      setSnack('Account is not pending approval.');
      return;
    }

    setApproving(true);

    try {
      await api.put(`/users/${approveTarget.user_id}`, {
        is_approved: 1,
      });

      setSnack('Official account approved successfully.');
      setApproveTarget(null);

      await fetchUsers();
    } catch (err) {
      const d = err.response?.data?.detail;

      setSnack(
        Array.isArray(d)
          ? d.map((e) => e.msg).join(', ')
          : d || 'Error approving official account'
      );
    } finally {
      setApproving(false);
    }
  };

  // OPEN ADD USER DIALOG
  const handleAdd = () => {
    setEditUser(null);
    setForm({ ...EMPTY_FORM });
    setPasswordError('');
    setOpen(true);
  };

  // OPEN EDIT USER DIALOG
  const handleEdit = (user) => {
    setEditUser(user);

    setForm({
      username: user.username || '',
      email: user.email || '',
      first_name: user.first_name || '',
      last_name: user.last_name || '',
      contact: user.contact || '',
      password: '',
      confirmPassword: '',
      roles: getRoles(user)[0] || 'official',
      is_active: Boolean(user.is_active),
    });

    setPasswordError('');
    setOpen(true);
  };

  // SAVE OR UPDATE USER
  const handleSave = async () => {
    if (!isSuperAdmin || saving) return;

    if (
      !form.username.trim() ||
      !form.first_name.trim() ||
      !form.last_name.trim()
    ) {
      setSnack('Please complete all required fields.');
      return;
    }

    if (
      (!editUser || form.password) &&
      form.password.length < 6
    ) {
      setPasswordError('Password must be at least 6 characters');
      return;
    }

    if (form.password !== form.confirmPassword) {
      setPasswordError('Passwords do not match');
      return;
    }

    setPasswordError('');
    setSaving(true);

    try {
      const payload = {
        username: form.username.trim(),
        email: form.email.trim() || null,
        first_name: form.first_name.trim(),
        last_name: form.last_name.trim(),
        contact: form.contact.trim() || null,
        roles: [form.roles],
        is_active: form.is_active,
      };

      if (form.password) {
        payload.password = form.password;
      }

      if (editUser) {
        await api.put(`/users/${editUser.user_id}`, payload);
        setSnack('User updated successfully');
      } else {
        await api.post('/users', payload);
        setSnack('User registered successfully');
      }

      setOpen(false);
      await fetchUsers();
    } catch (err) {
      const d = err.response?.data?.detail;

      setSnack(
        Array.isArray(d)
          ? d.map((e) => e.msg).join(', ')
          : d || 'Error saving user'
      );
    } finally {
      setSaving(false);
    }
  };

  // DELETE USER
  const handleDelete = async () => {
    if (!isSuperAdmin || !deleteTarget || deleting) return;

    setDeleting(true);

    try {
      await api.delete(`/users/${deleteTarget.user_id}`);

      setSnack('User deleted successfully');
      setDeleteTarget(null);

      await fetchUsers();
    } catch (err) {
      const d = err.response?.data?.detail;

      setSnack(
        Array.isArray(d)
          ? d.map((e) => e.msg).join(', ')
          : d || 'Error deleting user'
      );
    } finally {
      setDeleting(false);
    }
  };

  // UPDATE FORM FIELD
  const updateForm = (field, value) => {
    setForm((prev) => ({
      ...prev,
      [field]: value,
    }));
  };

  // SEARCH AND FILTER USERS
  const filteredUsers = users.filter((user) => {
    const query = search.toLowerCase().trim();

    const searchable = [
      user.username,
      user.email,
      user.first_name,
      user.last_name,
      user.contact,
    ]
      .filter(Boolean)
      .join(' ')
      .toLowerCase();

    const matchesSearch = searchable.includes(query);

    const matchesRole =
      !roleFilter || getRoles(user).includes(roleFilter);

    return matchesSearch && matchesRole;
  });

  const pendingCount = users.filter(isPending).length;

  // TABLE COLUMNS
  const columns = [
    {
      field: 'username',
      headerName: 'Username',
      flex: 1,
      minWidth: 150,
    },
    {
      field: 'first_name',
      headerName: 'First Name',
      flex: 1,
      minWidth: 120,
    },
    {
      field: 'last_name',
      headerName: 'Last Name',
      flex: 1,
      minWidth: 120,
    },
    {
      field: 'email',
      headerName: 'Email',
      flex: 1,
      minWidth: 180,
    },
    {
      field: 'roles',
      headerName: 'Role',
      minWidth: 140,
      renderCell: ({ row }) => (
        <Chip
          size="small"
          label={getRoles(row).join(', ')}
          color={
            getRoles(row).includes('super_admin')
              ? 'primary'
              : 'default'
          }
        />
      ),
    },
    {
      field: 'is_active',
      headerName: 'Status',
      minWidth: 175,
      renderCell: ({ row }) => {
        if (isPending(row)) {
          return (
            <Chip
              label="Pending Approval"
              color="warning"
              size="small"
            />
          );
        }

        if (!row.is_active) {
          return (
            <Chip
              icon={<Block />}
              label="Disabled"
              color="error"
              size="small"
            />
          );
        }

        return (
          <Chip
            icon={<CheckCircle />}
            label="Active"
            color="success"
            size="small"
          />
        );
      },
    },
    {
      field: 'actions',
      headerName: 'Actions',
      sortable: false,
      filterable: false,
      minWidth: 290,
      renderCell: ({ row }) => {
        const isSelf =
          (
            currentUser?.user_id != null &&
            String(row.user_id) === String(currentUser.user_id)
          ) ||
          row.username === currentUser?.username;

        return (
          <Stack
            direction="row"
            spacing={1}
            alignItems="center"
            sx={{ height: '100%' }}
          >
            {/* APPROVE BUTTON */}
            {isSuperAdmin && isPending(row) && (
              <Button
                variant="contained"
                color="success"
                size="small"
                startIcon={<CheckCircle />}
                onClick={() => setApproveTarget(row)}
              >
                Approve
              </Button>
            )}

            {/* EDIT BUTTON */}
            {isSuperAdmin && (
              <Button
                variant="outlined"
                size="small"
                startIcon={<Edit />}
                onClick={() => handleEdit(row)}
              >
                Edit
              </Button>
            )}

            {/* DELETE BUTTON */}
            {isSuperAdmin && !isSelf && (
              <Button
                variant="outlined"
                color="error"
                size="small"
                startIcon={<Delete />}
                onClick={() => setDeleteTarget(row)}
              >
                Delete
              </Button>
            )}
          </Stack>
        );
      },
    },
  ];

  // RENDER USER MANAGEMENT INTERFACE
  return (
    <Box sx={{ p: 3 }}>

      {/* PAGE HEADER */}
      <Stack
        direction="row"
        justifyContent="space-between"
        alignItems="center"
        flexWrap="wrap"
        gap={2}
        sx={{ mb: 3 }}
      >
        <Box>
          <Typography variant="h5" fontWeight="bold">
            Users & Officials Management
          </Typography>

          <Typography variant="body2" color="text.secondary">
            Manage users and approve official accounts.
          </Typography>
        </Box>

        {isSuperAdmin && (
          <Button
            variant="contained"
            startIcon={<PersonAdd />}
            onClick={handleAdd}
          >
            Add User
          </Button>
        )}
      </Stack>

      {/* PENDING APPROVAL COUNTER */}
      {pendingCount > 0 && (
        <Box sx={{ mb: 2 }}>
          <Chip
            color="warning"
            label={`${pendingCount} Pending Approval`}
          />
        </Box>
      )}

      {/* SEARCH AND ROLE FILTER */}
      <Stack
        direction={{ xs: 'column', sm: 'row' }}
        spacing={2}
        sx={{ mb: 2 }}
      >
        <TextField
          label="Search users"
          size="small"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          sx={{ minWidth: 250 }}
        />

        <FormControl size="small" sx={{ minWidth: 180 }}>
          <InputLabel>Role</InputLabel>

          <Select
            label="Role"
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
          >
            <MenuItem value="">All Roles</MenuItem>

            {AVAILABLE_ROLES.map((role) => (
              <MenuItem key={role} value={role}>
                {role.replace(/_/g, ' ')}
              </MenuItem>
            ))}
          </Select>
        </FormControl>

        <Button
          variant="outlined"
          onClick={fetchUsers}
          disabled={loading}
        >
          Refresh
        </Button>
      </Stack>

      {/* USERS TABLE */}
      <Box sx={{ height: 600, width: '100%' }}>
        <DataGrid
          rows={filteredUsers}
          columns={columns}
          getRowId={(row) => row.user_id}
          loading={loading}
          disableRowSelectionOnClick
          pageSizeOptions={[10, 25, 50]}
          initialState={{
            pagination: {
              paginationModel: {
                pageSize: 10,
                page: 0,
              },
            },
          }}
        />
      </Box>

      {/* ADD / EDIT USER DIALOG */}
      <Dialog
        open={open}
        onClose={() => !saving && setOpen(false)}
        fullWidth
        maxWidth="sm"
      >
        <DialogTitle>
          {editUser ? 'Edit User' : 'Register User'}
        </DialogTitle>

        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            <TextField
              label="Username"
              value={form.username}
              onChange={(e) =>
                updateForm('username', e.target.value)
              }
              required
              fullWidth
            />

            <TextField
              label="First Name"
              value={form.first_name}
              onChange={(e) =>
                updateForm('first_name', e.target.value)
              }
              required
              fullWidth
            />

            <TextField
              label="Last Name"
              value={form.last_name}
              onChange={(e) =>
                updateForm('last_name', e.target.value)
              }
              required
              fullWidth
            />

            <TextField
              label="Email"
              type="email"
              value={form.email}
              onChange={(e) =>
                updateForm('email', e.target.value)
              }
              fullWidth
            />

            <TextField
              label="Contact Number"
              value={form.contact}
              onChange={(e) =>
                updateForm('contact', e.target.value)
              }
              fullWidth
            />

            <FormControl fullWidth>
              <InputLabel>Role</InputLabel>

              <Select
                label="Role"
                value={form.roles}
                onChange={(e) =>
                  updateForm('roles', e.target.value)
                }
              >
                {AVAILABLE_ROLES.map((role) => (
                  <MenuItem key={role} value={role}>
                    {role.replace(/_/g, ' ')}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>

            <TextField
              label={
                editUser
                  ? 'New Password (optional)'
                  : 'Password'
              }
              type="password"
              value={form.password}
              onChange={(e) =>
                updateForm('password', e.target.value)
              }
              error={Boolean(passwordError)}
              required={!editUser}
              fullWidth
            />

            <TextField
              label="Confirm Password"
              type="password"
              value={form.confirmPassword}
              onChange={(e) =>
                updateForm('confirmPassword', e.target.value)
              }
              error={Boolean(passwordError)}
              helperText={passwordError}
              required={!editUser}
              fullWidth
            />

            <FormControlLabel
              control={
                <Switch
                  checked={form.is_active}
                  onChange={(e) =>
                    updateForm('is_active', e.target.checked)
                  }
                />
              }
              label="Active Account"
            />
          </Stack>
        </DialogContent>

        <DialogActions>
          <Button
            disabled={saving}
            onClick={() => setOpen(false)}
          >
            Cancel
          </Button>

          <Button
            variant="contained"
            onClick={handleSave}
            disabled={saving}
          >
            {saving ? 'Saving...' : 'Save'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* APPROVAL CONFIRMATION DIALOG */}
      <Dialog
        open={Boolean(approveTarget)}
        onClose={() => !approving && setApproveTarget(null)}
        fullWidth
        maxWidth="xs"
      >
        <DialogTitle>
          Approve Official Account
        </DialogTitle>

        <DialogContent>
          <Typography>
            Are you sure you want to approve the official account
            {' '}
            <strong>{approveTarget?.username}</strong>?
          </Typography>

          <Typography
            variant="body2"
            color="text.secondary"
            sx={{ mt: 2 }}
          >
            Verify that this user is an authorized barangay official
            before approving the account. Approval allows the user
            to log in if the account is active.
          </Typography>
        </DialogContent>

        <DialogActions>
          <Button
            disabled={approving}
            onClick={() => setApproveTarget(null)}
          >
            Cancel
          </Button>

          <Button
            variant="contained"
            color="success"
            startIcon={<CheckCircle />}
            onClick={handleApprove}
            disabled={approving}
          >
            {approving ? 'Approving...' : 'Confirm Approval'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* DELETE CONFIRMATION DIALOG */}
      <Dialog
        open={Boolean(deleteTarget)}
        onClose={() => !deleting && setDeleteTarget(null)}
        fullWidth
        maxWidth="xs"
      >
        <DialogTitle>Delete User</DialogTitle>

        <DialogContent>
          <Typography>
            Are you sure you want to delete
            {' '}
            <strong>{deleteTarget?.username}</strong>?
          </Typography>
        </DialogContent>

        <DialogActions>
          <Button
            disabled={deleting}
            onClick={() => setDeleteTarget(null)}
          >
            Cancel
          </Button>

          <Button
            variant="contained"
            color="error"
            onClick={handleDelete}
            disabled={deleting}
          >
            {deleting ? 'Deleting...' : 'Delete'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* NOTIFICATION */}
      <Snackbar
        open={Boolean(snack)}
        autoHideDuration={5000}
        message={snack}
        onClose={() => setSnack('')}
      />
    </Box>
  );
}