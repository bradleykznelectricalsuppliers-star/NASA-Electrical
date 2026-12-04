import 'dotenv/config';
import crypto from 'crypto';
import fs from 'fs';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;

function getFirebaseApiKey(): string {
  try {
    const configPath = path.resolve(__dirname, 'firebase-applet-config.json');
    if (fs.existsSync(configPath)) {
      const raw = JSON.parse(fs.readFileSync(configPath, 'utf-8')) as { apiKey?: string };
      if (raw.apiKey) return raw.apiKey;
    }
  } catch (err) {
    console.warn('Unable to read firebase-applet-config.json:', err);
  }
  return process.env.VITE_FIREBASE_API_KEY || '';
}

const ALLOWED_SA_BANKS = new Set([
  'FNB',
  'Standard Bank',
  'Absa',
  'Nedbank',
  'Capitec',
  'Investec',
]);

const ADMIN_EMAIL = 'bradley.kznelectricalsuppliers@gmail.com';
const DATA_DIR = path.resolve(__dirname, '.data');
const CALLBACKS_FILE = path.resolve(DATA_DIR, 'callbacks.json');
const ALLOWED_NETWORKS = new Set(['Vodacom', 'MTN', 'Cell C', 'Telkom', 'Other']);

interface CallbackRequestRecord {
  id: string;
  phone: string;
  name: string;
  network: string;
  topic: string;
  status: 'pending' | 'called';
  createdAt: string;
  calledAt?: string;
}

const callbackRateMap = new Map<string, number[]>();

function isRateLimited(ipKey: string, maxRequests = 10, windowMs = 10 * 60 * 1000): boolean {
  const now = Date.now();
  const recent = (callbackRateMap.get(ipKey) || []).filter((ts) => now - ts < windowMs);
  if (recent.length >= maxRequests) {
    callbackRateMap.set(ipKey, recent);
    return true;
  }
  recent.push(now);
  callbackRateMap.set(ipKey, recent);
  return false;
}

function readCallbacks(): CallbackRequestRecord[] {
  try {
    if (!fs.existsSync(CALLBACKS_FILE)) {
      return [];
    }
    const raw = fs.readFileSync(CALLBACKS_FILE, 'utf-8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as CallbackRequestRecord[]) : [];
  } catch (err) {
    console.warn('Unable to read callbacks file:', err);
    return [];
  }
}

function writeCallbacks(records: CallbackRequestRecord[]): void {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.writeFileSync(CALLBACKS_FILE, JSON.stringify(records.slice(0, 200), null, 2), 'utf-8');
}

async function verifyAdminFromAuthHeader(
  authHeader: string | undefined
): Promise<{ ok: true; uid: string; email: string } | { ok: false; status: number; error: string }> {
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return { ok: false, status: 401, error: 'Authentication required.' };
  }
  const idToken = authHeader.slice('Bearer '.length).trim();
  if (!idToken) {
    return { ok: false, status: 401, error: 'Invalid authentication token.' };
  }
  const firebaseApiKey = getFirebaseApiKey();
  if (!firebaseApiKey) {
    return { ok: false, status: 503, error: 'Authentication service is not configured.' };
  }

  const lookupResp = await fetch(
    `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(firebaseApiKey)}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ idToken }),
    }
  );
  if (!lookupResp.ok) {
    return { ok: false, status: 401, error: 'Session expired. Please sign in again.' };
  }
  const lookupData = (await lookupResp.json()) as {
    users?: Array<{ localId: string; email?: string; emailVerified?: boolean }>;
  };
  const verifiedUser = lookupData.users?.[0];
  if (!verifiedUser?.localId || verifiedUser.emailVerified !== true) {
    return { ok: false, status: 403, error: 'Verified Google account required.' };
  }
  const email = (verifiedUser.email || '').toLowerCase();
  if (email !== ADMIN_EMAIL) {
    return { ok: false, status: 403, error: 'Branch Manager access only.' };
  }
  return { ok: true, uid: verifiedUser.localId, email };
}

function getGenAIClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

interface CatalogSnapshotItem {
  id: string;
  supplierId: string;
  supplierName: string;
  name: string;
  brand: string;
  category: string;
  specs: string;
  unit: string;
  priceZAR: number;
  stockQty: number;
  city: string;
  suburb: string;
  distanceKm: number;
  deliveryRadiusKm: number;
  deliveryFeeZAR: number;
  withinDeliveryZone: boolean;
}

function resolveSiteBaseUrl(): string {
  const envUrl = (process.env.APP_URL || '').trim();
  if (envUrl && envUrl !== 'MY_APP_URL') {
    try {
      const parsed = new URL(envUrl);
      if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
        return parsed.origin;
      }
    } catch {
      // Ignore invalid APP_URL
    }
  }
  return 'https://nasaelectricalsa.com';
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', service: 'nasaelectricalsa' });
  });

  app.get('/robots.txt', (_req, res) => {
    const baseUrl = resolveSiteBaseUrl();
    res.type('text/plain').send(`User-agent: *\nAllow: /\n\nSitemap: ${baseUrl}/sitemap.xml\n`);
  });

  app.get('/sitemap.xml', (_req, res) => {
    const baseUrl = resolveSiteBaseUrl();
    const today = new Date().toISOString().slice(0, 10);
    const xml = [
      '<?xml version="1.0" encoding="UTF-8"?>',
      '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
      '  <url>',
      `    <loc>${escapeXml(baseUrl)}/</loc>`,
      `    <lastmod>${today}</lastmod>`,
      '    <changefreq>daily</changefreq>',
      '    <priority>1.0</priority>',
      '  </url>',
      '</urlset>',
      '',
    ].join('\n');
    res.type('application/xml').send(xml);
  });

  app.post('/api/contact', (req, res) => {
    const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
    const phone = typeof req.body?.phone === 'string' ? req.body.phone.trim() : '';
    const message = typeof req.body?.message === 'string' ? req.body.message.trim() : '';

    if (name.length < 2 || name.length > 100) {
      return res.status(400).json({ error: 'Please provide your name or company (2-100 characters).' });
    }
    if (phone.length < 6 || phone.length > 30) {
      return res.status(400).json({ error: 'Please provide a valid South African phone number.' });
    }
    if (message.length < 8 || message.length > 800) {
      return res.status(400).json({ error: 'Please enter a message (8-800 characters).' });
    }

    const ticketRef = `NASA-INQ-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    return res.json({
      received: true,
      ticketRef,
      branchManager: 'Bradley',
      directPhone: '0765788123',
      receivedAt: new Date().toISOString(),
    });
  });

  app.post('/api/callbacks', (req, res) => {
    const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
    if (isRateLimited(clientIp)) {
      return res.status(429).json({
        error: 'Too many callback requests from this connection. Please wait a few minutes or dial Please Call Me.',
      });
    }

    const phone = typeof req.body?.phone === 'string' ? req.body.phone.trim() : '';
    const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
    const network = typeof req.body?.network === 'string' ? req.body.network.trim() : 'Other';
    const topic = typeof req.body?.topic === 'string' ? req.body.topic.trim() : 'Free Callback Request';

    const digitsOnly = phone.replace(/\D/g, '');
    if (!/^[0-9+\s()-]{8,24}$/.test(phone) || digitsOnly.length < 9 || digitsOnly.length > 15) {
      return res.status(400).json({
        error: 'Please enter a valid 10-digit South African phone number (e.g. 082 555 0194).',
      });
    }
    if (name.length > 100) {
      return res.status(400).json({ error: 'Name must be 100 characters or fewer.' });
    }
    if (topic.length > 120) {
      return res.status(400).json({ error: 'Topic must be 120 characters or fewer.' });
    }

    const safeNetwork = ALLOWED_NETWORKS.has(network) ? network : 'Other';
    const callbackRef = `NASA-CB-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    const record: CallbackRequestRecord = {
      id: callbackRef,
      phone,
      name: name || 'Store Customer',
      network: safeNetwork,
      topic: topic || 'Free Callback Request',
      status: 'pending',
      createdAt: new Date().toISOString(),
    };

    try {
      const existing = readCallbacks();
      writeCallbacks([record, ...existing]);
    } catch (err) {
      console.error('Failed to persist callback request:', err);
      return res.status(500).json({ error: 'Unable to save callback request right now.' });
    }

    return res.json({
      received: true,
      callbackRef,
      branchManager: 'Bradley',
      directPhone: '0765788123',
      createdAt: record.createdAt,
    });
  });

  app.get('/api/callbacks', async (req, res) => {
    try {
      const authResult = await verifyAdminFromAuthHeader(req.headers.authorization);
      if (authResult.ok === false) {
        return res.status(authResult.status).json({ error: authResult.error });
      }
      const records = readCallbacks();
      return res.json({ callbacks: records });
    } catch (err) {
      console.error('Error listing callbacks:', err);
      return res.status(500).json({ error: 'Unable to load callback requests.' });
    }
  });

  app.patch('/api/callbacks/:id', async (req, res) => {
    try {
      const authResult = await verifyAdminFromAuthHeader(req.headers.authorization);
      if (authResult.ok === false) {
        return res.status(authResult.status).json({ error: authResult.error });
      }
      const id = String(req.params.id || '').trim();
      if (!/^NASA-CB-[A-F0-9]{6}$/.test(id)) {
        return res.status(400).json({ error: 'Invalid callback reference ID.' });
      }
      const nextStatus = req.body?.status;
      if (nextStatus !== 'pending' && nextStatus !== 'called') {
        return res.status(400).json({ error: 'Status must be pending or called.' });
      }

      const records = readCallbacks();
      const idx = records.findIndex((item) => item.id === id);
      if (idx === -1) {
        return res.status(404).json({ error: 'Callback request not found.' });
      }

      records[idx] = {
        ...records[idx],
        status: nextStatus,
        calledAt: nextStatus === 'called' ? new Date().toISOString() : undefined,
      };
      writeCallbacks(records);
      return res.json({ callback: records[idx] });
    } catch (err) {
      console.error('Error updating callback:', err);
      return res.status(500).json({ error: 'Unable to update callback status.' });
    }
  });

  app.post('/api/payments/authorize', async (req, res) => {
    try {
      const authHeader = req.headers.authorization;
      if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return res.status(401).json({ error: 'Authentication required to authorize online payments.' });
      }
      const idToken = authHeader.slice('Bearer '.length).trim();
      if (!idToken) {
        return res.status(401).json({ error: 'Invalid authentication token.' });
      }

      const firebaseApiKey = getFirebaseApiKey();
      if (!firebaseApiKey) {
        return res.status(503).json({ error: 'Authentication service is not configured.' });
      }

      const lookupResp = await fetch(
        `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(firebaseApiKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ idToken }),
        }
      );

      if (!lookupResp.ok) {
        return res.status(401).json({ error: 'Session expired. Please sign in again before paying.' });
      }

      const lookupData = (await lookupResp.json()) as {
        users?: Array<{ localId: string; emailVerified?: boolean }>;
      };
      const verifiedUser = lookupData.users?.[0];
      if (!verifiedUser?.localId || verifiedUser.emailVerified !== true) {
        return res.status(403).json({ error: 'Verified Google account required for checkout.' });
      }

      // Guard against sensitive raw card PAN or CVV transmission
      if ('cardNumber' in (req.body || {}) || 'cvv' in (req.body || {}) || 'cvc' in (req.body || {})) {
        return res.status(400).json({ error: 'Raw card numbers and CVV values must never be transmitted.' });
      }

      const amountZAR = Number(req.body?.amountZAR);
      const paymentMethod = req.body?.paymentMethod;
      const bankName = typeof req.body?.bankName === 'string' ? req.body.bankName.trim() : '';
      const cardLast4 = typeof req.body?.cardLast4 === 'string' ? req.body.cardLast4.trim() : '';
      const cardholderName =
        typeof req.body?.cardholderName === 'string' ? req.body.cardholderName.trim() : '';

      if (!Number.isFinite(amountZAR) || amountZAR <= 0 || amountZAR > 50000000) {
        return res.status(400).json({ error: 'Invalid ZAR payment amount.' });
      }

      if (paymentMethod !== 'card' && paymentMethod !== 'instant_eft' && paymentMethod !== 'trade_eft') {
        return res.status(400).json({ error: 'Unsupported payment method.' });
      }

      if (paymentMethod === 'card') {
        if (cardholderName.length < 2 || cardholderName.length > 100) {
          return res.status(400).json({ error: 'Please enter the cardholder name.' });
        }
        if (!/^\d{4}$/.test(cardLast4)) {
          return res.status(400).json({ error: 'Please enter the 4-digit card reference.' });
        }
      }

      if (paymentMethod === 'instant_eft' && !ALLOWED_SA_BANKS.has(bankName)) {
        return res.status(400).json({ error: 'Please select a valid South African bank for Instant EFT.' });
      }

      const tokenHex = crypto.randomBytes(4).toString('hex').toUpperCase();
      const paymentReference = `NASA-PAY-${tokenHex}`;
      const paymentStatus = paymentMethod === 'trade_eft' ? 'pending_eft' : 'paid';

      return res.json({
        authorized: true,
        paymentReference,
        paymentMethod,
        paymentStatus,
        authorizedAt: new Date().toISOString(),
        payerUid: verifiedUser.localId,
      });
    } catch (err) {
      console.error('Payment authorization error:', err);
      return res.status(500).json({ error: 'Unable to authorize payment right now.' });
    }
  });

  app.post('/api/geocode', async (req, res) => {
    try {
      const address = typeof req.body?.address === 'string' ? req.body.address.trim() : '';
      if (!address || address.length < 2) {
        return res.status(400).json({ error: 'Please enter a valid South African suburb, city, or street address.' });
      }

      const mapsKey = process.env.VITE_GOOGLE_MAPS_API_KEY || process.env.GOOGLE_MAPS_API_KEY;
      if (!mapsKey) {
        return res.status(503).json({ error: 'Google Maps API key is not configured on the server.' });
      }

      const url = new URL('https://maps.googleapis.com/maps/api/geocode/json');
      url.searchParams.set('address', `${address}, South Africa`);
      url.searchParams.set('components', 'country:ZA');
      url.searchParams.set('region', 'za');
      url.searchParams.set('key', mapsKey);

      const response = await fetch(url.toString());
      const data = await response.json() as {
        status: string;
        error_message?: string;
        results?: Array<{
          formatted_address: string;
          geometry: { location: { lat: number; lng: number } };
          address_components?: Array<{ long_name: string; types: string[] }>;
        }>;
      };

      if (data.status === 'OVER_QUERY_LIMIT' || response.status === 429) {
        return res.status(429).json({
          error: 'Google Maps geocoding quota reached.',
          status: 'RESOURCE_EXHAUSTED',
        });
      }

      if (data.status !== 'OK' || !data.results || data.results.length === 0) {
        return res.status(404).json({
          error: data.error_message || `No South African location found for "${address}".`,
        });
      }

      const top = data.results[0];
      const cityComp = top.address_components?.find(
        (c) => c.types.includes('locality') || c.types.includes('administrative_area_level_2')
      );
      const suburbComp = top.address_components?.find(
        (c) => c.types.includes('sublocality') || c.types.includes('neighborhood')
      );

      return res.json({
        lat: top.geometry.location.lat,
        lng: top.geometry.location.lng,
        formattedAddress: top.formatted_address,
        city: cityComp?.long_name || address,
        suburb: suburbComp?.long_name || cityComp?.long_name || address,
      });
    } catch (err) {
      console.error('Geocode proxy error:', err);
      return res.status(500).json({ error: 'Unable to look up address coordinates right now.' });
    }
  });

  app.post('/api/ai/find-suppliers', async (req, res) => {
    try {
      const ai = getGenAIClient();
      if (!ai) {
        return res.status(503).json({
          error: 'GEMINI_API_KEY is missing. Please configure it in the Settings > Secrets panel.',
        });
      }

      const query = typeof req.body?.query === 'string' ? req.body.query.trim() : '';
      if (!query) {
        return res.status(400).json({ error: 'Please describe the electrical items or project requirements you need.' });
      }

      const customerLocation = req.body?.customerLocation || {
        label: 'Johannesburg, Gauteng',
        lat: -26.2041,
        lng: 28.0473,
      };
      const items: CatalogSnapshotItem[] = Array.isArray(req.body?.items)
        ? req.body.items.slice(0, 60)
        : [];
      const sortPreference = typeof req.body?.sortPreference === 'string'
        ? req.body.sortPreference
        : 'balanced';

      const compactCatalog = items.map((item) => ({
        id: item.id,
        name: item.name,
        brand: item.brand,
        category: item.category,
        specs: item.specs,
        unit: item.unit,
        priceZAR: item.priceZAR,
        stockQty: item.stockQty,
        supplierName: item.supplierName,
        suburb: item.suburb,
        city: item.city,
        distanceKm: Number(item.distanceKm.toFixed(1)),
        deliveryRadiusKm: item.deliveryRadiusKm,
        deliveryFeeZAR: item.deliveryFeeZAR,
        withinDeliveryZone: item.withinDeliveryZone,
      }));

      const systemInstruction = [
        'You are NasaElectricalSA.com, an expert South African electrical store, procurement bot, and wholesale supplier-matching assistant.',
        'Your job is to match a customer request (contractor, electrician, homeowner, solar installer, or facility buyer) against ONLY the live inventory items provided in the JSON catalog.',
        'Never invent products, suppliers, prices, or stock counts not present in the catalog.',
        'Prioritize: (1) Real-time stock availability (stockQty > 0), (2) Items deliverable within the supplier delivery zone (withinDeliveryZone === true) or closest distanceKm, and (3) Competitive priceZAR.',
        'Be familiar with South African electrical terminology: SABS, SANS 10142-1, CoC (Certificate of Compliance), Twin & Earth, Surfix, SWA armoured cable, CBI / Schneider / Chint breakers, earth leakage (ELCB/RCCB 30mA), Sunsynk / Deye / Dyness solar, DB boards, Eskom/municipal load-shedding backup.',
        'Keep the summary concise (2-3 plain-language sentences), practical, and focused on why these suppliers/items fit the location, budget, and real-time stock.',
      ].join(' ');

      const prompt = JSON.stringify({
        customerQuery: query,
        customerLocation,
        sortPreference,
        liveCatalog: compactCatalog,
      });

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          systemInstruction,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              summary: {
                type: Type.STRING,
                description: 'Concise 2-3 sentence procurement recommendation explaining matched suppliers, stock, proximity, and pricing in ZAR.',
              },
              matchedItemIds: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: 'Ordered list of matching inventory item IDs from liveCatalog (best matches first, max 12). Only include items with stockQty > 0 unless none exist.',
              },
              technicalNote: {
                type: Type.STRING,
                description: 'Short practical SANS 10142-1 or installation compatibility tip relevant to the requested electrical items.',
              },
              estimatedBundleZAR: {
                type: Type.NUMBER,
                description: 'Estimated combined item total in ZAR for the recommended items (excluding optional delivery unless clear).',
              },
              recommendedAction: {
                type: Type.STRING,
                description: 'Short actionable next step for the buyer, e.g., Reserve same-day delivery from nearby Gauteng branches.',
              },
            },
            required: ['summary', 'matchedItemIds', 'technicalNote', 'estimatedBundleZAR', 'recommendedAction'],
          },
        },
      });

      const rawText = (response.text ?? '').trim();
      if (!rawText) {
        return res.status(502).json({ error: 'The AI procurement assistant returned an empty response. Please try again.' });
      }

      const parsed = JSON.parse(rawText);
      const validIds = new Set(items.map((i) => i.id));
      const filteredIds = Array.isArray(parsed.matchedItemIds)
        ? parsed.matchedItemIds.filter((id: unknown): id is string => typeof id === 'string' && validIds.has(id))
        : [];

      return res.json({
        summary: String(parsed.summary || ''),
        matchedItemIds: filteredIds,
        technicalNote: String(parsed.technicalNote || ''),
        estimatedBundleZAR: Number(parsed.estimatedBundleZAR || 0),
        recommendedAction: String(parsed.recommendedAction || ''),
      });
    } catch (err: unknown) {
      console.error('Gemini supplier-finder error:', err);
      const msg = err instanceof Error ? err.message : 'Unknown AI error';
      if (msg.includes('429') || msg.includes('RESOURCE_EXHAUSTED')) {
        return res.status(429).json({
          error: 'AI request rate limit reached. Please wait a moment or check your billing quota in Settings > Secrets.',
        });
      }
      if (msg.includes('403') || msg.includes('PERMISSION_DENIED') || msg.includes('API_KEY_INVALID')) {
        return res.status(403).json({
          error: 'Invalid or unauthorized Gemini API key. Please verify your key in Settings > Secrets.',
        });
      }
      return res.status(500).json({
        error: `Unable to complete AI supplier search: ${msg}`,
      });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`NasaElectricalSA.com server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
