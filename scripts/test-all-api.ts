/**
 * Comprehensive API test for all mobile endpoints.
 * Run: TOKEN=<jwt> npx tsx scripts/test-all-api.ts
 */
import axios, { AxiosInstance } from 'axios';

const API_BASE = 'http://localhost:8000/api';
const TOKEN = process.env.TOKEN ?? '';

if (!TOKEN) {
  console.error('Usage: TOKEN=<jwt> npx tsx scripts/test-all-api.ts');
  process.exit(1);
}

let client: AxiosInstance;
let companyId: string | null = null;
let invoiceId: string | null = null;
let clientId: string | null = null;
let supplierId: string | null = null;
let productId: string | null = null;

let passed = 0;
let failed = 0;
let skipped = 0;

async function test(name: string, fn: () => Promise<void>) {
  try {
    await fn();
    passed++;
    console.log(`  ✅ ${name}`);
  } catch (e: any) {
    const status = e.response?.status;
    const msg = e.response?.data?.message ?? e.response?.data?.error ?? e.message;
    if (status === 404 && msg?.includes('not found')) {
      skipped++;
      console.log(`  ⏭️  ${name} → 404 (no data yet, skipped)`);
    } else {
      failed++;
      console.log(`  ❌ ${name} → ${status ?? 'ERR'}: ${msg}`);
      if (e.response?.data) {
        console.log(`     Response: ${JSON.stringify(e.response.data).slice(0, 300)}`);
      }
    }
  }
}

async function main() {
  client = axios.create({
    baseURL: API_BASE,
    headers: {
      'Accept': 'application/json',
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${TOKEN}`,
    },
  });

  console.log(`\n🔗 Testing API at: ${API_BASE}\n`);

  // ── Auth / User ─────────────────────────────────────────────
  console.log('📋 Auth & User');

  await test('GET /v1/me', async () => {
    const res = await client.get('/v1/me');
    const user = res.data;
    if (!user.id || !user.email) throw new Error('Missing user fields');
    console.log(`     → User: ${user.email} (${user.firstName} ${user.lastName})`);
  });

  // ── Companies ───────────────────────────────────────────────
  console.log('\n🏢 Companies');

  await test('GET /v1/companies', async () => {
    const res = await client.get('/v1/companies');
    const body = res.data;
    // Backend wraps in { data: [...] }
    const companies = body.data ?? body;
    if (!Array.isArray(companies)) throw new Error(`Expected array, got ${typeof companies}: ${JSON.stringify(body).slice(0, 200)}`);
    console.log(`     → ${companies.length} companies`);
    if (companies.length > 0) {
      companyId = companies[0].id;
      console.log(`     → Using company: ${companies[0].name} (${companyId})`);
    }
  });

  if (companyId) {
    client.defaults.headers['X-Company'] = companyId;

    await test(`GET /v1/companies/${companyId}`, async () => {
      const res = await client.get(`/v1/companies/${companyId}`);
      if (!res.data.name) throw new Error('Missing company name');
      console.log(`     → ${res.data.name} (CIF: ${res.data.cif})`);
    });
  }

  // ── Dashboard ───────────────────────────────────────────────
  console.log('\n📊 Dashboard');

  await test('GET /v1/dashboard/stats', async () => {
    const res = await client.get('/v1/dashboard/stats');
    const stats = res.data;
    // Actual shape: { invoices: { total, incoming, outgoing }, clientCount, productCount, amountsByDirection, monthlyTotals, recentActivity }
    console.log(`     → Invoices: ${stats.invoices?.total ?? '?'}, Clients: ${stats.clientCount ?? '?'}, Products: ${stats.productCount ?? '?'}`);
    console.log(`     → Revenue: ${stats.amountsByDirection?.incoming ?? '?'}, Expenses: ${stats.amountsByDirection?.outgoing ?? '?'}`);
    console.log(`     → Monthly totals: ${stats.monthlyTotals?.length ?? 0} months`);
    console.log(`     → Recent activity: ${stats.recentActivity?.length ?? 0}`);
  });

  // ── Invoices ────────────────────────────────────────────────
  console.log('\n🧾 Invoices');

  await test('GET /v1/invoices (page 1)', async () => {
    const res = await client.get('/v1/invoices', { params: { page: 1, limit: 5 } });
    const body = res.data;
    // Actual shape: { data: [...], total, page, limit }
    if (!body.data) throw new Error(`Unexpected shape: ${JSON.stringify(body).slice(0, 200)}`);
    console.log(`     → ${body.total} total, page ${body.page}, limit ${body.limit}`);
    if (body.data.length > 0) {
      invoiceId = body.data[0].id;
      console.log(`     → First: #${body.data[0].number} (${body.data[0].total} ${body.data[0].currency})`);
    }
  });

  await test('GET /v1/invoices?direction=incoming', async () => {
    const res = await client.get('/v1/invoices', { params: { direction: 'incoming', limit: 3 } });
    console.log(`     → ${res.data.total} incoming invoices`);
  });

  await test('GET /v1/invoices?direction=outgoing', async () => {
    const res = await client.get('/v1/invoices', { params: { direction: 'outgoing', limit: 3 } });
    console.log(`     → ${res.data.total} outgoing invoices`);
  });

  await test('GET /v1/invoices?search=test', async () => {
    const res = await client.get('/v1/invoices', { params: { search: 'test', limit: 3 } });
    console.log(`     → ${res.data.total} results for "test"`);
  });

  if (invoiceId) {
    await test(`GET /v1/invoices/${invoiceId}`, async () => {
      const res = await client.get(`/v1/invoices/${invoiceId}`);
      const inv = res.data;
      console.log(`     → #${inv.number}: ${inv.total} ${inv.currency}, ${inv.lines?.length ?? 0} lines, status: ${inv.status}`);
    });
  }

  // ── Clients ─────────────────────────────────────────────────
  console.log('\n👥 Clients');

  await test('GET /v1/clients', async () => {
    const res = await client.get('/v1/clients', { params: { limit: 5 } });
    const body = res.data;
    if (!body.data) throw new Error(`Unexpected shape: ${JSON.stringify(body).slice(0, 200)}`);
    console.log(`     → ${body.total} total clients`);
    if (body.data.length > 0) {
      clientId = body.data[0].id;
      console.log(`     → First: ${body.data[0].name}`);
    }
  });

  if (clientId) {
    await test(`GET /v1/clients/${clientId}`, async () => {
      const res = await client.get(`/v1/clients/${clientId}`);
      console.log(`     → ${res.data.name} (${res.data.type})`);
    });
  }

  // ── Suppliers ───────────────────────────────────────────────
  console.log('\n📦 Suppliers');

  await test('GET /v1/suppliers', async () => {
    const res = await client.get('/v1/suppliers', { params: { limit: 5 } });
    const body = res.data;
    if (!body.data) throw new Error(`Unexpected shape: ${JSON.stringify(body).slice(0, 200)}`);
    console.log(`     → ${body.total} total suppliers`);
    if (body.data.length > 0) {
      supplierId = body.data[0].id;
      console.log(`     → First: ${body.data[0].name}`);
    }
  });

  if (supplierId) {
    await test(`GET /v1/suppliers/${supplierId}`, async () => {
      const res = await client.get(`/v1/suppliers/${supplierId}`);
      console.log(`     → ${res.data.name}`);
    });
  }

  // ── Products ────────────────────────────────────────────────
  console.log('\n🏷️  Products');

  await test('GET /v1/products', async () => {
    const res = await client.get('/v1/products', { params: { limit: 5 } });
    const body = res.data;
    if (!body.data) throw new Error(`Unexpected shape: ${JSON.stringify(body).slice(0, 200)}`);
    console.log(`     → ${body.total} total products`);
    if (body.data.length > 0) {
      productId = body.data[0].id;
      console.log(`     → First: ${body.data[0].name} (${body.data[0].defaultPrice} ${body.data[0].currency})`);
    }
  });

  if (productId) {
    await test(`GET /v1/products/${productId}`, async () => {
      const res = await client.get(`/v1/products/${productId}`);
      console.log(`     → ${res.data.name}`);
    });
  }

  // ── Sync ────────────────────────────────────────────────────
  console.log('\n🔄 Sync');

  await test('GET /v1/sync/status', async () => {
    const res = await client.get('/v1/sync/status');
    const s = res.data;
    // Actual shape: { syncEnabled, lastSyncedAt, hasValidToken, syncDaysBack }
    console.log(`     → Sync enabled: ${s.syncEnabled}, hasValidToken: ${s.hasValidToken}, lastSynced: ${s.lastSyncedAt ?? 'never'}`);
  });

  // ── e-Factura Messages ──────────────────────────────────────
  console.log('\n📨 e-Factura Messages');

  await test('GET /v1/efactura-messages', async () => {
    const res = await client.get('/v1/efactura-messages', { params: { limit: 5 } });
    const body = res.data;
    console.log(`     → ${body.total ?? '?'} messages, page ${body.page ?? '?'}`);
  });

  // ── ANAF Token ──────────────────────────────────────────────
  console.log('\n🔑 ANAF Token');

  await test('GET /v1/anaf/status', async () => {
    const res = await client.get('/v1/anaf/status');
    const s = res.data;
    // Actual shape: { connected, hasToken, expiresAt, isExpired, lastUsedAt, createdAt }
    console.log(`     → connected: ${s.connected}, hasToken: ${s.hasToken}, isExpired: ${s.isExpired ?? '-'}`);
  });

  // ── Bank Accounts ───────────────────────────────────────────
  console.log('\n🏦 Bank Accounts');

  await test('GET /v1/bank-accounts', async () => {
    const res = await client.get('/v1/bank-accounts');
    const accounts = res.data?.data ?? res.data;
    console.log(`     → ${Array.isArray(accounts) ? accounts.length : '?'} accounts`);
  });

  // ── Document Series ─────────────────────────────────────────
  console.log('\n📄 Document Series');

  await test('GET /v1/document-series', async () => {
    const res = await client.get('/v1/document-series');
    const series = res.data?.data ?? res.data;
    console.log(`     → ${Array.isArray(series) ? series.length : '?'} series`);
  });

  // ── VAT Report ──────────────────────────────────────────────
  console.log('\n📈 VAT Report');

  await test('GET /v1/reports/vat?year=2025&month=1', async () => {
    const res = await client.get('/v1/reports/vat', { params: { year: 2025, month: 1 } });
    const r = res.data;
    console.log(`     → Period: ${r.period}, Net VAT: ${r.netVat}`);
  });

  // ── Notifications (may not exist) ─────────────────────────
  console.log('\n🔔 Notifications');

  await test('GET /v1/notifications', async () => {
    const res = await client.get('/v1/notifications', { params: { limit: 5 } });
    const body = res.data;
    console.log(`     → ${body.total ?? body.length ?? '?'} notifications`);
  });

  // ── Summary ─────────────────────────────────────────────────
  console.log(`\n${'─'.repeat(50)}`);
  console.log(`✅ Passed: ${passed}`);
  console.log(`❌ Failed: ${failed}`);
  console.log(`⏭️  Skipped: ${skipped}`);
  console.log(`📊 Total: ${passed + failed + skipped}`);
  console.log(`${'─'.repeat(50)}\n`);

  process.exit(failed > 0 ? 1 : 0);
}

main().catch((e) => {
  console.error('Fatal error:', e.message);
  process.exit(1);
});
