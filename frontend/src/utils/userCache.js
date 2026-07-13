let cached = null;
let promise = null;
let ts = 0;
const TTL = 30000;

export const getCachedUsers = async (api) => {
  const now = Date.now();
  if (cached && (now - ts) < TTL) return cached;
  if (promise) return promise;
  promise = (async () => {
    try {
      const res = await api.get('/superadmin/users/', {
        headers: { Authorization: `Token ${localStorage.getItem('token')}` }
      });
      cached = Array.isArray(res.data) ? res.data : res.data?.results || res.data?.users || [];
      ts = Date.now();
      return cached;
    } finally {
      promise = null;
    }
  })();
  return promise;
};

export const invalidateUserCache = () => {
  cached = null;
  ts = 0;
};

export const getCachedUsersSync = () => cached;
