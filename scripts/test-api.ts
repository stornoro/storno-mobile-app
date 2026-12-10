/**
 * Quick API connectivity test — run with: npx tsx scripts/test-api.ts
 */
import axios from 'axios';

const API_BASE = process.env.API_BASE ?? 'http://localhost:8000/api';

async function main() {
  console.log(`Testing API at: ${API_BASE}\n`);

  // 1. Health check — auth endpoint returns 401 for bad creds (proves server is up)
  try {
    await axios.post(`${API_BASE}/auth`, { email: 'test@test.com', password: 'wrong' });
    console.log('[UNEXPECTED] Auth returned 200 with bad credentials');
  } catch (e: any) {
    if (e.response?.status === 401) {
      console.log('[OK] POST /api/auth → 401 (backend reachable, auth working)');
    } else {
      console.log(`[FAIL] POST /api/auth → ${e.message}`);
    }
  }

  // 2. Unauthenticated /me should return 401
  try {
    await axios.get(`${API_BASE}/v1/me`);
    console.log('[UNEXPECTED] /v1/me returned 200 without token');
  } catch (e: any) {
    if (e.response?.status === 401) {
      console.log('[OK] GET /api/v1/me → 401 (JWT guard working)');
    } else {
      console.log(`[FAIL] GET /api/v1/me → ${e.message}`);
    }
  }

  // 3. Check CORS headers (mobile needs these)
  try {
    const res = await axios.options(`${API_BASE}/auth`, {
      headers: { Origin: 'http://localhost:8081' },
    });
    const corsHeader = res.headers['access-control-allow-origin'];
    if (corsHeader) {
      console.log(`[OK] CORS → Access-Control-Allow-Origin: ${corsHeader}`);
    } else {
      console.log('[WARN] No CORS Access-Control-Allow-Origin header (may be OK for native)');
    }
  } catch (e: any) {
    console.log(`[INFO] OPTIONS /api/auth → ${e.response?.status ?? e.message} (CORS preflight — OK for native)`);
  }

  console.log('\n--- Done ---');
}

main();
