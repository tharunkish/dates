export default {
  async fetch(request, env) {
    const corsHeaders = {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, PUT, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, X-Sync-Key, If-None-Match, If-Match',
      'Access-Control-Expose-Headers': 'ETag',
    };

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: corsHeaders });
    }

    const syncKey = request.headers.get('X-Sync-Key')?.trim();
    if (!syncKey || syncKey.length < 4) {
      return new Response(JSON.stringify({ error: 'Missing or invalid X-Sync-Key' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const kvKey = `sync:${syncKey}`;

    if (request.method === 'GET') {
      const { value, metadata } = await env.DATES_KV.getWithMetadata(kvKey, { type: 'text' });
      if (!value) {
        return new Response(JSON.stringify({ exams: null, updatedAt: null }), {
          status: 200,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }

      const etag = metadata?.updatedAt ? `"${metadata.updatedAt}"` : undefined;
      const ifNoneMatch = request.headers.get('If-None-Match');
      if (etag && ifNoneMatch === etag) {
        return new Response(null, { status: 304, headers: { ...corsHeaders, ETag: etag } });
      }

      return new Response(value, {
        status: 200,
        headers: {
          ...corsHeaders,
          'Content-Type': 'application/json',
          ...(etag ? { ETag: etag } : {}),
        },
      });
    }

    if (request.method === 'PUT') {
      // Conditional write: reject stale overwrites so concurrent devices cannot clobber each other.
      const ifMatch = request.headers.get('If-Match')?.trim();
      if (ifMatch) {
        const { metadata } = await env.DATES_KV.getWithMetadata(kvKey, { type: 'text' });
        const currentEtag = metadata?.updatedAt ? '"' + metadata.updatedAt + '"' : null;
        if (currentEtag !== ifMatch) {
          return new Response(JSON.stringify({ error: 'ETag mismatch' }), {
            status: 412,
            headers: {
              ...corsHeaders,
              'Content-Type': 'application/json',
              ...(currentEtag ? { ETag: currentEtag } : {}),
            },
          });
        }
      }
      const body = await request.json();
      const updatedAt = String(body.updatedAt || Date.now());

      // Preserve existing sessions if an older client PUT omits the field.
      let sessions = body.sessions ?? null;
      if (sessions === null) {
        try {
          const { value } = await env.DATES_KV.getWithMetadata(kvKey, { type: 'text' });
          if (value) {
            const existing = JSON.parse(value);
            if (Array.isArray(existing?.sessions)) sessions = existing.sessions;
          }
        } catch {
          // Ignore parse/read errors; fall through to empty default below.
        }
      }
      if (!Array.isArray(sessions)) sessions = [];

      const payload = JSON.stringify({
        exams: body.exams,
        todos: body.todos ?? [],
        sessions,
        updatedAt,
      });

      await env.DATES_KV.put(kvKey, payload, { metadata: { updatedAt } });

      return new Response(JSON.stringify({ ok: true, updatedAt }), {
        status: 200,
        headers: {
          ...corsHeaders,
          'Content-Type': 'application/json',
          ETag: `"${updatedAt}"`,
        },
      });
    }

    return new Response('Method Not Allowed', { status: 405, headers: corsHeaders });
  },
};
