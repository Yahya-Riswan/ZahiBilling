import api from '../api';

export const getInventory = () => api.get('/inventory/');
export const addInventoryItem = (data) => api.post('/inventory/add', data);
export const updateInventoryItem = (id, data) => api.put(`/inventory/update/${id}`, data);
export const deleteInventoryItem = (id) => api.delete(`/inventory/delete/${id}`);