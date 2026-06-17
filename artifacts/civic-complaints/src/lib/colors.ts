export function getSeverityColor(severity?: string) {
  switch (severity?.toLowerCase()) {
    case 'critical':
      return 'bg-red-500/10 text-red-500 border-red-500/20';
    case 'high':
      return 'bg-orange-500/10 text-orange-500 border-orange-500/20';
    case 'medium':
      return 'bg-yellow-500/10 text-yellow-500 border-yellow-500/20';
    case 'low':
      return 'bg-green-500/10 text-green-500 border-green-500/20';
    default:
      return 'bg-slate-500/10 text-slate-500 border-slate-500/20';
  }
}

export function getStatusColor(status?: string) {
  switch (status?.toLowerCase()) {
    case 'pending':
      return 'text-orange-400';
    case 'in progress':
      return 'text-blue-400';
    case 'resolved':
      return 'text-green-400';
    case 'closed':
      return 'text-slate-400';
    default:
      return 'text-slate-400';
  }
}
