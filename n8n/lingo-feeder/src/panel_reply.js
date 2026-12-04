// The answer to feeder.retexia.com for "check" (Test connection), "send" (a reply from the panel) or an unknown seller.
const a = $('Panel Action').first().json;
const s = $('Seller').first().json;
const err = r => {
  const e = (r && (r.error || (r.body && r.body.error))) || null;
  if (!e) return '';
  return typeof e === 'string' ? e : `${e.code ? '(' + e.code + ') ' : ''}${e.error_user_msg || e.message || 'error'}`.slice(0, 300);
};
const body = r => (r && r.body !== undefined ? r.body : r) || {};
// Why Meta says the number can't send freely (health_status: the number, its WhatsApp account, business, app).
const healthWhy = h => {
  const why = [];
  for (const en of (h || {}).entities || []) {
    if (!en || en.can_send_message === 'AVAILABLE') continue;
    for (const x of en.errors || []) why.push(`${en.entity_type || ''} ${x.error_code || ''}: ${x.error_description || ''}`.trim());
    for (const x of en.additional_info || []) why.push(`${en.entity_type || ''}: ${x}`.trim());
  }
  return why.join(' · ').slice(0, 160);
};

if (!s.ok) return [{ json: { reply: { ok: false, error: s.why || 'unknown seller' } } }];
if (!s.token || !s.phone_number_id) return [{ json: { reply: { ok: false, error: 'No WhatsApp number or token saved yet.' } } }];

if (a.action === 'check') {
  const info = $('WA: Number Info').first().json;
  const sub = $('WA: Subscribe App').isExecuted ? $('WA: Subscribe App').first().json : null;
  const apps = $('WA: Subscribed Apps').isExecuted ? $('WA: Subscribed Apps').first().json : null;
  const e = err(info);
  const i = body(info);
  const list = apps && !err(apps) ? (body(apps).data || []) : [];
  const subscribed = apps && !err(apps) ? list.length > 0 : null;
  // Every app that gets this number's messages: two apps = two bots answering the same customer.
  const app_names = list.map(x => String(((x || {}).whatsapp_business_api_data || {}).name || ((x || {}).whatsapp_business_api_data || {}).id || 'an app')).slice(0, 5);
  return [{ json: { reply: {
    ok: !e && !!i.id, error: e || (i.id ? null : 'WhatsApp did not answer'),
    info: e ? null : { display_phone_number: i.display_phone_number || '', verified_name: i.verified_name || '', quality_rating: i.quality_rating || '',
                       code_verification_status: i.code_verification_status || '', name_status: i.name_status || '', platform_type: i.platform_type || '',
                       status: i.status || '', can_send: (i.health_status || {}).can_send_message || '', health_errors: healthWhy(i.health_status) },
    subscribed, subscribe_error: (sub && err(sub)) || (apps ? err(apps) || null : null), apps: app_names,
  } } }];
}

// send
const r = $('WA: Send Reply').first().json;
const e = err(r);
const id = ((body(r).messages || [])[0] || {}).id || null;
return [{ json: { reply: { ok: !e && !!id, wa_id: id, error: e || (id ? null : 'WhatsApp did not accept the message') } } }];
