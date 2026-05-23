function transformRecord(raw) {
  const createdDate = new Date(raw.created_at);
  const resolvedDate = raw.resolved_at ? new Date(raw.resolved_at) : null;
  const slaDeadline  = raw.sla_deadline ? new Date(raw.sla_deadline) : null;

  // Resolution time in hours
  const resolutionHours = resolvedDate
    ? parseFloat(((resolvedDate - createdDate) / 3_600_000).toFixed(2))
    : null;

  // SLA breach: compare against resolved_at if done, otherwise compare against NOW()
  let isSlaBreached = false;
  let breachHours   = 0;
  if (slaDeadline) {
    const compareTime = resolvedDate || new Date();
    if (compareTime > slaDeadline) {
      isSlaBreached = true;
      breachHours   = parseFloat(((compareTime - slaDeadline) / 3_600_000).toFixed(2));
    }
  }

  // Time dimensions
  const year     = createdDate.getFullYear();
  const month    = String(createdDate.getMonth() + 1).padStart(2, '0');
  const monthYear = `${year}-${month}`;
  const quarter   = `${year}-Q${Math.ceil((createdDate.getMonth() + 1) / 3)}`;

  return {
    complaint_id:     raw.complaint_id,
    complaint_number: raw.complaint_number,
    category_name:    raw.category_name || 'Unknown',
    priority:         raw.priority,
    status:           raw.status,
    created_date:     createdDate.toISOString().split('T')[0],
    resolved_date:    resolvedDate ? resolvedDate.toISOString().split('T')[0] : null,
    resolution_hours: resolutionHours,
    sla_hours:        raw.sla_hours,
    sla_deadline:     raw.sla_deadline,
    is_sla_breached:  isSlaBreached,
    breach_hours:     breachHours,
    agent_id:         raw.agent_id,
    agent_name:       raw.agent_name,
    customer_id:      raw.customer_id,
    customer_name:    raw.customer_name,
    customer_rating:  raw.customer_rating,
    month_year:       monthYear,
    quarter:          quarter,
    year:             year,
  };
}

function transform(rawRecords) {
  return rawRecords.map(transformRecord);
}

module.exports = { transform };
