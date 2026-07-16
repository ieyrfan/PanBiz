/* PanBiz - API Service Layer */
const Api = (function(){
  const BASE = window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1'
    ? 'http://localhost:3000/api'
    : '/api';
  let _token = localStorage.getItem('panbiz_token') || null;
  let _user = null;

  function setToken(t){ _token = t; if(t) localStorage.setItem('panbiz_token', t); else localStorage.removeItem('panbiz_token'); }
  function setUser(u){ _user = u; if(u) localStorage.setItem('panbiz_user', JSON.stringify(u)); else { _user=null; localStorage.removeItem('panbiz_user'); } }
  function getToken(){ return _token; }
  function getUser(){
    if(_user) return _user;
    try { _user = JSON.parse(localStorage.getItem('panbiz_user')); } catch(e){ _user=null; }
    return _user;
  }

  async function request(method, path, body){
    const opts = { method, headers: { 'Content-Type': 'application/json' } };
    if(_token) opts.headers['Authorization'] = 'Bearer ' + _token;
    if(body) opts.body = JSON.stringify(body);
    const res = await fetch(BASE + path, opts);
    const data = await res.json();
    if(!res.ok) throw { status: res.status, ...data };
    return data;
  }

  function get(path){ return request('GET', path); }
  function post(path, body){ return request('POST', path, body); }
  function put(path, body){ return request('PUT', path, body); }
  function patch(path, body){ return request('PATCH', path, body); }
  function del(path){ return request('DELETE', path); }

  // Auth
  async function login(staffCode, pin){
    const data = await post('/auth/login', { staff_code: staffCode, pin });
    setToken(data.token);
    setUser(data.user);
    return data.user;
  }
  function logout(){
    setToken(null); setUser(null);
    localStorage.removeItem('panbiz_token');
    localStorage.removeItem('panbiz_user');
  }

  // Health check
  async function checkHealth(){
    try { const res = await fetch(BASE.replace('/api','') + '/health'); return res.ok; }
    catch(e){ return false; }
  }

  return {
    setToken, getToken, getUser, setUser,
    login, logout, checkHealth,
    get, post, put, patch, del,
    get token(){ return _token; },
    get user(){ return getUser(); },
    get isOnline(){ return !!_token; },
  };
})();
