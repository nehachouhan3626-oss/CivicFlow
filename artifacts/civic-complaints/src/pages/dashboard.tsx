import { useGetDashboardStats, useGetDepartmentWorkload, useGetHeatmapData, useListComplaints } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { AlertTriangle, CheckCircle2, Clock, Activity, MapPin, Download } from "lucide-react";
import { Link } from "wouter";
import { getSeverityColor } from "@/lib/colors";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from "recharts";
import { Skeleton } from "@/components/ui/skeleton";

export function Dashboard() {
  const { data: stats, isLoading: statsLoading } = useGetDashboardStats();
  const { data: workload, isLoading: workloadLoading } = useGetDepartmentWorkload();
  const { data: heatmap, isLoading: heatmapLoading } = useGetHeatmapData();
  const { data: complaints, isLoading: complaintsLoading } = useListComplaints({ status: "Pending", severity: "Critical" });
  const { data: allComplaints } = useListComplaints({});

  const handleExportCSV = () => {
    if (!allComplaints?.length) return;
    const headers = ["ID", "Title", "Category", "Severity", "Status", "Department", "Location", "People Affected", "Safety Risk", "Environmental Risk", "Priority Score", "Upvotes", "Submitted"];
    const rows = allComplaints.map(c => [
      c.id, `"${c.title.replace(/"/g, '""')}"`, c.category, c.severity, c.status,
      c.department, `"${c.location.replace(/"/g, '""')}"`, c.peopleAffected,
      c.safetyRisk, c.environmentalRisk, c.priorityScore, c.upvotes,
      new Date(c.createdAt).toLocaleString()
    ]);
    const csv = [headers.join(","), ...rows.map(r => r.join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = `civicflow-report-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click(); URL.revokeObjectURL(url);
  };

  if (statsLoading || workloadLoading || heatmapLoading || complaintsLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-10 w-64" />
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map(i => <Skeleton key={i} className="h-32" />)}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <Skeleton className="lg:col-span-2 h-96" />
          <Skeleton className="h-96" />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">CivicFlow Dashboard</h1>
          <p className="text-muted-foreground mt-1">Real-time civic operations overview.</p>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={handleExportCSV}
          disabled={!allComplaints?.length}
          className="border-primary/40 text-primary hover:bg-primary/10 shrink-0"
        >
          <Download className="w-4 h-4 mr-2" />
          Export CSV Report
        </Button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="bg-card/50 border-destructive/20">
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <CardTitle className="text-sm font-medium text-destructive">Critical Issues</CardTitle>
            <AlertTriangle className="h-4 w-4 text-destructive" />
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold">{stats?.critical || 0}</div>
            <p className="text-xs text-muted-foreground mt-1">Requires immediate attention</p>
          </CardContent>
        </Card>
        
        <Card className="bg-card/50">
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <CardTitle className="text-sm font-medium">Pending Review</CardTitle>
            <Clock className="h-4 w-4 text-orange-500" />
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold">{stats?.pending || 0}</div>
            <p className="text-xs text-muted-foreground mt-1">In triage queue</p>
          </CardContent>
        </Card>

        <Card className="bg-card/50">
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <CardTitle className="text-sm font-medium">In Progress</CardTitle>
            <Activity className="h-4 w-4 text-primary" />
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold">{stats?.inProgress || 0}</div>
            <p className="text-xs text-muted-foreground mt-1">Currently being addressed</p>
          </CardContent>
        </Card>

        <Card className="bg-card/50">
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <CardTitle className="text-sm font-medium">Resolved</CardTitle>
            <CheckCircle2 className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold">{stats?.resolved || 0}</div>
            <p className="text-xs text-muted-foreground mt-1">Closed successfully</p>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-2 bg-card/50 border-border">
          <CardHeader>
            <CardTitle>Department Workload</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-[300px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={workload} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#333" vertical={false} />
                  <XAxis dataKey="department" stroke="#888" fontSize={12} tickLine={false} axisLine={false} />
                  <YAxis stroke="#888" fontSize={12} tickLine={false} axisLine={false} />
                  <Tooltip 
                    cursor={{ fill: 'rgba(255,255,255,0.05)' }} 
                    contentStyle={{ backgroundColor: '#111827', borderColor: '#374151' }}
                  />
                  <Bar dataKey="inProgress" stackId="a" fill="#06b6d4" name="In Progress" radius={[0, 0, 4, 4]} />
                  <Bar dataKey="pending" stackId="a" fill="#f97316" name="Pending" />
                  <Bar dataKey="critical" stackId="a" fill="#ef4444" name="Critical" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <Card className="bg-card/50 border-border flex flex-col">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-destructive">
              <AlertTriangle className="h-5 w-5" />
              Critical Pending
            </CardTitle>
          </CardHeader>
          <CardContent className="flex-1 overflow-auto pr-2">
            <div className="space-y-4">
              {complaints?.slice(0, 5).map(complaint => (
                <Link key={complaint.id} href={`/complaints/${complaint.id}`}>
                  <div className="p-3 border border-border rounded-md hover:border-primary/50 transition-colors bg-background cursor-pointer group">
                    <div className="flex justify-between items-start mb-2">
                      <h4 className="font-semibold text-sm line-clamp-1 group-hover:text-primary transition-colors">{complaint.title}</h4>
                      <span className={`text-[10px] uppercase font-bold px-2 py-0.5 rounded-full border ${getSeverityColor(complaint.severity)}`}>
                        {complaint.severity}
                      </span>
                    </div>
                    <div className="flex justify-between items-center text-xs text-muted-foreground">
                      <span className="flex items-center gap-1">
                        <MapPin className="h-3 w-3" />
                        {complaint.location.split(',')[0]}
                      </span>
                      <span>Score: <strong className="text-foreground">{complaint.priorityScore}</strong></span>
                    </div>
                  </div>
                </Link>
              ))}
              {(!complaints || complaints.length === 0) && (
                <div className="text-center py-8 text-muted-foreground text-sm">
                  No critical pending issues.
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
