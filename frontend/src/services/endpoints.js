import api from './api';

export const authService = {
  register: (payload) => api.post('/auth/register/', payload),
  login: (payload) => api.post('/auth/login/', payload),
  logout: (refresh) => api.post('/auth/logout/', { refresh }),
  getProfile: () => api.get('/auth/me/'),
  updateProfile: (payload, isMultipart = false) =>
    api.patch('/auth/me/', payload, isMultipart ? { headers: { 'Content-Type': 'multipart/form-data' } } : undefined),
  changePassword: (payload) => api.post('/auth/change-password/', payload),
  forgotPassword: (email) => api.post('/auth/forgot-password/', { email }),
  resetPassword: (payload) => api.post('/auth/reset-password/', payload),
  listAuthors: () => api.get('/auth/authors/'),
  listUsers: (params) => api.get('/auth/users/', { params }),
  createUser: (payload) => api.post('/auth/users/', payload),
  updateUser: (id, payload) => api.patch(`/auth/users/${id}/`, payload),
  deleteUser: (id) => api.delete(`/auth/users/${id}/`),
  getRoleMatrix: () => api.get('/auth/users/role_matrix/'),
};

export const dashboardService = {
  getStats: () => api.get('/dashboard/'),
};

export const articleService = {
  list: (params) => api.get('/articles/', { params }),
  get: (id) => api.get(`/articles/${id}/`),
  create: (payload) => api.post('/articles/', payload),
  update: (id, payload) => api.patch(`/articles/${id}/`, payload),
  remove: (id) => api.delete(`/articles/${id}/`),
  publish: (id) => api.post(`/articles/${id}/publish/`),
  unpublish: (id) => api.post(`/articles/${id}/unpublish/`),
  duplicate: (id) => api.post(`/articles/${id}/duplicate/`),
};

export const categoryService = {
  list: (params) => api.get('/categories/', { params }),
  listAll: () => api.get('/categories/', { params: { all: 'true' } }),
  create: (payload) => api.post('/categories/', payload),
  update: (id, payload) => api.patch(`/categories/${id}/`, payload),
  remove: (id) => api.delete(`/categories/${id}/`),
};

export const tagService = {
  list: (params) => api.get('/tags/', { params }),
  listAll: () => api.get('/tags/', { params: { all: 'true' } }),
  create: (payload) => api.post('/tags/', payload),
  update: (id, payload) => api.patch(`/tags/${id}/`, payload),
  remove: (id) => api.delete(`/tags/${id}/`),
};

export const mediaService = {
  list: (params) => api.get('/media/', { params }),
  upload: (formData) =>
    api.post('/media/', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    }),
  update: (id, payload) => api.patch(`/media/${id}/`, payload),
  remove: (id) => api.delete(`/media/${id}/`),
};

export const seoService = {
  getSettings: () => api.get('/seo/settings/'),
  updateSettings: (payload) => api.patch('/seo/settings/', payload),
  getAudit: () => api.get('/seo/audit/'),
};
