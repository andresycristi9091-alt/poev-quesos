const { neon } = require('@neondatabase/serverless');
const crypto = require('crypto');
const sql = neon(process.env.DATABASE_URL);
const SECRET = process.env.AUTH_SECRET || '';
const b64 = b => Buffer.from(b).toString('base64url');
function sign(p) { const body = b64(JSON.stringify(p)); const sig = crypto.createHmac('sha256', SECRET).update(body).digest('base64url'); return body + '.' + sig; }
function verify(t) {
  if (!t || !SECRET) return null; const [body, sig] = t.split('.'); if (!body || !sig) return null;
  const ok = crypto.createHmac('sha256', SECRET).update(body).digest('base64url');
  if (sig.length !== ok.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(ok))) return null;
  try { const p = JSON.parse(Buffer.from(body, 'base64url').toString()); return p.exp > Date.now() ? p : null } catch { return null }
}
function hashPw(pw) { const salt = crypto.randomBytes(16).toString('hex'); return salt + ':' + crypto.scryptSync(pw, salt, 64).toString('hex'); }
function checkPw(pw, stored) { const [salt, h] = stored.split(':'); const x = crypto.scryptSync(pw, salt, 64).toString('hex'); return x.length === h.length && crypto.timingSafeEqual(Buffer.from(x), Buffer.from(h)); }
function cookie(req, n) { const m = (req.headers.cookie || '').split(/;\s*/).find(c => c.startsWith(n + '=')); return m ? m.slice(n.length + 1) : null; }
function me(req) { return verify(cookie(req, 'poev')); }
function setSession(res, u) {
  const exp = Date.now() + 30 * 864e5;
  res.setHeader('Set-Cookie', `poev=${sign({ n: u.name, r: u.role, exp })}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${30 * 86400}`);
}
function clearSession(res) { res.setHeader('Set-Cookie', 'poev=; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=0'); }
const canWrite = u => u && (u.r === 'admin' || u.r === 'editor');
async function body(req) { if (req.body && typeof req.body === 'object' && !Buffer.isBuffer(req.body)) return req.body; try { return JSON.parse(Buffer.isBuffer(req.body) ? req.body.toString() : (req.body || '{}')) } catch { return {} } }
module.exports = { sql, me, setSession, clearSession, hashPw, checkPw, canWrite, body };
