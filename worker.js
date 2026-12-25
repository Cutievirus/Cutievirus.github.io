// Cloudflare Worker entry: static site from ./docs (assets binding),
// API under /api/* proxied to Supabase edge functions.
//
// Mapping: /api/<name> -> /functions/v1/<name>, trailing ".json"
// stripped, so the old address keeps working:
//   cutievirus.com/api/patrons.json -> functions/v1/patrons
// Method, headers (including Authorization, for authenticated
// functions), query string, and body pass through untouched.
// run_worker_first in wrangler.jsonc limits Worker invocations to
// /api/*; everything else serves straight from static assets.

const FUNCTIONS_BASE =
	'https://tvgdispqrelpvxyjqnww.supabase.co/functions/v1';

export default {
	async fetch(request, env) {
		const url = new URL(request.url);
		if (!url.pathname.startsWith('/api/')) {
			return env.ASSETS.fetch(request);
		}
		const name = url.pathname
			.replace(/^\/api\//, '')
			.replace(/\.json$/, '');
		if (!name || name.includes('..')) {
			return new Response(JSON.stringify({ error: 'not found' }), {
				status: 404,
				headers: { 'Content-Type': 'application/json' },
			});
		}
		const target = `${FUNCTIONS_BASE}/${name}${url.search}`;
		return fetch(target, {
			method: request.method,
			headers: request.headers,
			body: ['GET', 'HEAD'].includes(request.method)
				? undefined
				: request.body,
			redirect: 'manual',
		});
	},
};
