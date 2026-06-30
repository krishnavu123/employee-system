import React, { useState, useEffect } from 'react';
import axios from 'axios';

function App() {
  // Employee list states
  const [employees, setEmployees] = useState([]);
  const [searchId, setSearchId] = useState('');
  const [searchedEmployee, setSearchedEmployee] = useState(null);
  
  // Create and Edit states
  const [employeeForm, setEmployeeForm] = useState({ name: '', email: '', department: '', salary: '' });
  const [editingId, setEditingId] = useState(null);

  // UI states
  const [message, setMessage] = useState({ text: '', type: '' }); // type: 'success', 'error', 'info'
  const [selectedEmployee, setSelectedEmployee] = useState(null);

  // Load employees on component mount
  useEffect(() => {
    loadEmployees();
  }, []);

  // Load all active employees
  const loadEmployees = async () => {
    try {
      const res = await axios.get('/api/employees/active');
      setEmployees(res.data);
    } catch (err) {
      showMsg('Failed to load active employees list.', 'error');
    }
  };

  // Helper to show messages
  const showMsg = (text, type = 'info') => {
    setMessage({ text, type });
    setTimeout(() => {
      setMessage({ text: '', type: '' });
    }, 4000);
  };

  // Handle employee input changes
  const handleEmployeeChange = (e) => {
    setEmployeeForm({ ...employeeForm, [e.target.name]: e.target.value });
  };

  // Create or Update employee record
  const handleEmployeeSubmit = async (e) => {
    e.preventDefault();
    try {
      const payload = {
        name: employeeForm.name,
        email: employeeForm.email,
        department: employeeForm.department,
        salary: Number(employeeForm.salary)
      };

      if (editingId) {
        await axios.put(`/api/employees/${editingId}`, payload);
        showMsg('Employee details updated.', 'success');
      } else {
        await axios.post('/api/employees', payload);
        showMsg('New employee created.', 'success');
      }

      setEmployeeForm({ name: '', email: '', department: '', salary: '' });
      setEditingId(null);
      loadEmployees();
    } catch (err) {
      showMsg(err.response?.data?.message || 'Failed to save employee record.', 'error');
    }
  };

  // Load employee data into the form for editing
  const handleEditInit = (emp) => {
    setEditingId(emp._id);
    setEmployeeForm({
      name: emp.name,
      email: emp.email,
      department: emp.department,
      salary: emp.salary.toString()
    });
  };

  // Soft delete employee (status set to INACTIVE)
  const handleDelete = async (id) => {
    if (!window.confirm('Delete this employee? (This will mark them as INACTIVE)')) return;
    try {
      await axios.delete(`/api/employees/${id}`);
      showMsg('Employee deleted (marked as INACTIVE).', 'success');
      loadEmployees();
      if (searchedEmployee && searchedEmployee._id === id) {
        setSearchedEmployee({ ...searchedEmployee, status: 'INACTIVE' });
      }
      if (selectedEmployee && selectedEmployee._id === id) {
        setSelectedEmployee(null);
      }
    } catch (err) {
      showMsg('Failed to delete employee.', 'error');
    }
  };

  // Search employee by unique ID
  const handleSearch = async (e) => {
    e.preventDefault();
    if (!searchId.trim()) return;
    try {
      const res = await axios.get(`/api/employees/${searchId.trim()}`);
      setSearchedEmployee(res.data);
      showMsg('Employee found.', 'success');
    } catch (err) {
      setSearchedEmployee(null);
      showMsg('Employee ID not found.', 'error');
    }
  };

  // View inline details
  const handleViewDetails = (emp) => {
    setSelectedEmployee(emp);
  };

  return (
    <div className="container" style={{ marginTop: '20px' }}>
      
      {/* Alert Messages */}
      {message.text && (
        <div className={`alert alert-${message.type}`} style={{ marginBottom: '15px' }}>
          {message.text}
        </div>
      )}

      {/* Main Header */}
      <div className="header">
        <div>
          <h1>Employee Management System</h1>
          
        </div>
      </div>

      {/* Main Dashboard Layout */}
      <div className="layout">
        
        {/* Left Side: Add / Edit Form */}
        <div className="sidebar">
          <h3>{editingId ? 'Edit Employee' : 'Add Employee'}</h3>
          <form onSubmit={handleEmployeeSubmit}>
            <div className="form-group">
              <label>Full Name</label>
              <input
                type="text"
                name="name"
                value={employeeForm.name}
                onChange={handleEmployeeChange}
                placeholder="Enter name"
                required
              />
            </div>

            <div className="form-group">
              <label>Email</label>
              <input
                type="email"
                name="email"
                value={employeeForm.email}
                onChange={handleEmployeeChange}
                placeholder="Enter email (must be unique)"
                required
              />
            </div>

            <div className="form-group">
              <label>Department</label>
              <input
                type="text"
                name="department"
                value={employeeForm.department}
                onChange={handleEmployeeChange}
                placeholder="Enter department"
                required
              />
            </div>

            <div className="form-group">
              <label>Salary</label>
              <input
                type="number"
                name="salary"
                value={employeeForm.salary}
                onChange={handleEmployeeChange}
                placeholder="Enter salary"
                min="0"
                required
              />
            </div>

            <div style={{ display: 'flex', gap: '10px', marginTop: '15px' }}>
              <button type="submit">
                {editingId ? 'Save Changes' : 'Create Record'}
              </button>
              {editingId && (
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => {
                    setEditingId(null);
                    setEmployeeForm({ name: '', email: '', department: '', salary: '' });
                  }}
                >
                  Cancel
                </button>
              )}
            </div>
          </form>
        </div>

        {/* Right Side: Directory View & Actions */}
        <div className="main-content">
          
          {/* Search Box */}
          <div className="search-box">
            <input
              type="text"
              value={searchId}
              onChange={(e) => setSearchId(e.target.value)}
              placeholder="Find employee by database ID..."
            />
            <button onClick={handleSearch}>Search ID</button>
            {searchedEmployee && (
              <button className="btn-secondary" onClick={() => { setSearchedEmployee(null); setSearchId(''); }}>
                Clear
              </button>
            )}
          </div>

          {/* Search Result Details */}
          {searchedEmployee && (
            <div className="employee-details" style={{ backgroundColor: '#eef5fc', borderLeftColor: '#3498db' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <h4>Search Result</h4>
                <span className="link" onClick={() => setSearchedEmployee(null)}>Close</span>
              </div>
              <p><strong>ID:</strong> {searchedEmployee._id}</p>
              <p><strong>Name:</strong> {searchedEmployee.name}</p>
              <p><strong>Email:</strong> {searchedEmployee.email}</p>
              <p><strong>Department:</strong> {searchedEmployee.department}</p>
              <p><strong>Salary:</strong> ${searchedEmployee.salary}</p>
              <p>
                <strong>Status:</strong>{' '}
                <span className="badge" style={{ backgroundColor: searchedEmployee.status === 'ACTIVE' ? '#2ecc71' : '#e74c3c' }}>
                  {searchedEmployee.status}
                </span>
              </p>
            </div>
          )}

          {/* Selected Employee Details (View Snapshot) */}
          {selectedEmployee && (
            <div className="employee-details">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <h4>Employee Details Snapshot</h4>
                <span className="link" onClick={() => setSelectedEmployee(null)}>Close</span>
              </div>
              <p><strong>ID:</strong> {selectedEmployee._id}</p>
              <p><strong>Name:</strong> {selectedEmployee.name}</p>
              <p><strong>Email:</strong> {selectedEmployee.email}</p>
              <p><strong>Department:</strong> {selectedEmployee.department}</p>
              <p><strong>Salary:</strong> ${selectedEmployee.salary}</p>
              <p><strong>Status:</strong> <span className="badge">{selectedEmployee.status}</span></p>
              <p><strong>Created At:</strong> {new Date(selectedEmployee.createdAt).toLocaleString()}</p>
            </div>
          )}

          {/* Active Employee Table */}
          <h3>Active Directory</h3>
          {employees.length === 0 ? (
            <p>No active employees found.</p>
          ) : (
            <table>
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Email</th>
                  <th>Department</th>
                  <th>Salary</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {employees.map((emp) => (
                  <tr key={emp._id}>
                    <td>{emp.name}</td>
                    <td>{emp.email}</td>
                    <td>{emp.department}</td>
                    <td>{emp.salary}</td>
                    <td>
                      <div style={{ display: 'flex', gap: '5px' }}>
                        <button onClick={() => handleViewDetails(emp)}>View</button>
                        <button className="btn-secondary" onClick={() => handleEditInit(emp)}>Edit</button>
                        <button className="btn-danger" onClick={() => handleDelete(emp._id)}>Delete</button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

        </div>

      </div>
    </div>
  );
}

export default App;
