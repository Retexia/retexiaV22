// Health answer per number → bot_save_check (problems show as a banner in the seller's Lingo Feeder and in admin).
// health_status.can_send_message: AVAILABLE · LIMITED · BLOCKED (the worst of the number, its WhatsApp account,
// the business and the app). BLOCKED or a BANNED number = WhatsApp has stopped it: Lingo stops too.
const asked = $('Split Numbers').all();
return $input.all().map((r, i) => {
  const j = r.json || {};
  const b = j.body !== undefined ? j.body : j;
  const e = (b && b.error) || null;
  const err = e ? `${e.code ? '(' + e.code + ') ' : ''}${e.error_user_msg || e.message || 'error'}`.slice(0, 300) : null;
  const h = (b && b.health_status) || {};
  const why = [];
  for (const en of h.entities || []) {
    if (!en || en.can_send_message === 'AVAILABLE') continue;
    for (const x of en.errors || []) why.push(`${en.entity_type || ''} ${x.error_code || ''}: ${x.error_description || ''}`.trim());
    for (const x of en.additional_info || []) why.push(`${en.entity_type || ''}: ${x}`.trim());
  }
  return { json: { p: {
    phone_number_id: asked[i] ? asked[i].json.phone_number_id : null,
    ok: !err && !!(b && b.id),
    error: err || (b && b.id ? null : 'WhatsApp did not answer'),
    info: err ? {} : { display_phone_number: b.display_phone_number || '', verified_name: b.verified_name || '', quality_rating: b.quality_rating || '',
                        code_verification_status: b.code_verification_status || '', name_status: b.name_status || '',
                        status: b.status || '', can_send: h.can_send_message || '', health_errors: why.join(' · ').slice(0, 160) },
  } } };
}).filter(x => x.json.p.phone_number_id);
