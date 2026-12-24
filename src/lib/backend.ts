import { supabase, FUNCTIONS_URL } from './supabase';

export type Provider = 'patreon' | 'itchio';

async function authHeaders(): Promise<HeadersInit> {
	const { data: { session } } = await supabase.auth.getSession();
	if (!session) throw new Error('Not signed in');
	return {
		'Content-Type': 'application/json',
		'Authorization': `Bearer ${session.access_token}`
	};
}

/** Auth headers when a session exists, plain JSON headers otherwise. */
async function softAuthHeaders(): Promise<HeadersInit> {
	const { data: { session } } = await supabase.auth.getSession();
	const headers: Record<string, string> = { 'Content-Type': 'application/json' };
	if (session) headers['Authorization'] = `Bearer ${session.access_token}`;
	return headers;
}

/**
 * Start OAuth with a provider. Returns the provider's authorize URL.
 * When signed in, the session goes along so the backend knows whose
 * bundle the proven identity should silently join.
 */
export async function oauthStart(provider: Provider, next = '/connect'): Promise<string> {
	const res = await fetch(`${FUNCTIONS_URL}/oauth-start`, {
		method: 'POST',
		headers: await softAuthHeaders(),
		body: JSON.stringify({ provider, next })
	});
	if (!res.ok) throw new Error('Could not start OAuth');
	const { url } = await res.json();
	return url;
}

/** Start OAuth and send the browser to the provider. */
export async function connectProvider(provider: Provider) {
	location.href = await oauthStart(provider);
}

export interface ItchioLinkResult {
	login?: string;
	done?: boolean;
}

/**
 * itch.io hands its token back in the URL fragment; forward it to the
 * backend. The result says what happens next: follow `login` to sign
 * in, or `done` -- it joined the bundle you were already signed in as.
 */
export async function linkItchio(accessToken: string, state: string): Promise<ItchioLinkResult> {
	const res = await fetch(`${FUNCTIONS_URL}/itchio-link`, {
		method: 'POST',
		headers: await softAuthHeaders(),
		body: JSON.stringify({ access_token: accessToken, state })
	});
	const data = await res.json().catch(() => ({}));
	if (!res.ok) throw new Error(data.error ?? 'Link failed');
	return data;
}

/**
 * Unlink one connection from your bundle. It keeps its record,
 * starmium and keys, just as a bundle of one.
 */
export async function unlinkConnection(source: Provider, remoteId: string) {
	const res = await fetch(`${FUNCTIONS_URL}/unlink-connection`, {
		method: 'POST',
		headers: await authHeaders(),
		body: JSON.stringify({ source, remote_id: remoteId })
	});
	const data = await res.json().catch(() => ({}));
	if (!res.ok) throw new Error(data.error ?? 'Unlink failed');
	return data;
}

export interface ConnectionSummary {
	key: string;
	source: Provider;
	remote_id: string;
	credit_name: string | null;
	avatar_url: string | null;
	display_name: string | null;
	username: string | null;
	expires_at: string | null;
	updated_at: string;
	starmium: { total: number; spent: number; available: number };
}

export interface MembershipSummary {
	patreon_user_id: string;
	tier_title: string;
	tier_amount_cents: number;
	patron_status: string | null;
	lifetime_support_cents: number;
	campaign_lifetime_support_cents: number;
	currently_entitled_amount_cents: number;
	last_synced: string;
}

export interface RedemptionSummary {
	id: string;
	product_name: string;
	download_key: string;
	primary_key: string;
	starmium: { connection_id: string; amount: number }[];
	redeemed_at: string;
	products: { title: string | null } | null;
}

export interface Me {
	/** The connection this session belongs to. */
	session_key: string;
	is_admin: boolean;
	connections: ConnectionSummary[];
	memberships: MembershipSummary[];
	redemptions: RedemptionSummary[];
	starmium: number;
}

/** Your whole bundle: connections, starmium and redemptions. */
export async function getMe(): Promise<Me> {
	const res = await fetch(`${FUNCTIONS_URL}/me`, { headers: await authHeaders() });
	if (!res.ok) throw new Error('Not signed in');
	return res.json();
}

/**
 * Set the name a connection is credited under (the Patreon reward).
 * Pass null to clear it and fall back to the provider name.
 */
export async function setCreditName(connectionKey: string, creditName: string | null) {
	const res = await fetch(`${FUNCTIONS_URL}/set-credit-name`, {
		method: 'POST',
		headers: await authHeaders(),
		body: JSON.stringify({ connection_key: connectionKey, credit_name: creditName })
	});
	const data = await res.json();
	if (!res.ok) throw new Error(data.error ?? 'Save failed');
	return data;
}

export interface ClaimResult {
	ok: true;
	key: string;
	balance: number;
}

/** Claim a download key for a product, spending starmium. */
export async function claimKey(product: string): Promise<ClaimResult> {
	const res = await fetch(`${FUNCTIONS_URL}/claim-key`, {
		method: 'POST',
		headers: await authHeaders(),
		body: JSON.stringify({ product })
	});
	const data = await res.json();
	if (!res.ok) throw new Error(data.error ?? 'Claim failed');
	return data;
}

export interface ProductSummary {
	name: string;
	title: string;
	starmium_price: number;
	stock: number;
}

/** Public product catalog with live stock counts (for the /keys page). */
export async function getProducts(): Promise<ProductSummary[]> {
	const { data, error } = await supabase.rpc('get_products');
	if (error) throw error;
	return data;
}

/** Public patron credits (credit names + lifetime support, no private data). */
export async function getPatronCredits() {
	const { data, error } = await supabase.rpc('get_patron_credits');
	if (error) throw error;
	return data;
}

export async function signOut() {
	await supabase.auth.signOut();
}
