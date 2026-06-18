import { useRoute, useLocation } from "wouter";
import { 
  useGetComplaint, 
  useUpdateComplaintStatus, 
  useDeleteComplaint, 
  useUpvoteComplaint,
  useSimulateDuplicates,
  getGetComplaintQueryKey,
  getListComplaintsQueryKey
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { 
  AlertTriangle, 
  Calendar, 
  Copy, 
  MapPin, 
  Users, 
  ArrowUpCircle,
  Building,
  Activity,
  Trash2,
  TestTube
} from "lucide-react";
import { getSeverityColor, getStatusColor } from "@/lib/colors";
import { useToast } from "@/hooks/use-toast";
import { format } from "date-fns";
import { LocationMapPicker } from "@/components/location-map";

export function ComplaintDetail() {
  const [, params] = useRoute("/complaints/:id");
  const [, setLocation] = useLocation();
  const id = params?.id ? parseInt(params.id) : 0;
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: complaint, isLoading } = useGetComplaint(id, { query: { enabled: !!id } });
  
  const updateStatusMutation = useUpdateComplaintStatus();
  const deleteMutation = useDeleteComplaint();
  const upvoteMutation = useUpvoteComplaint();
  const simulateDuplicatesMutation = useSimulateDuplicates();

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-12 w-2/3" />
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <Skeleton className="md:col-span-2 h-96" />
          <Skeleton className="h-96" />
        </div>
      </div>
    );
  }

  if (!complaint) {
    return <div>Complaint not found</div>;
  }

  const showSmsAlert = (type: "resolved" | "critical", location: string) => {
    const phone = "+91-XXXXX-" + Math.floor(10000 + Math.random() * 90000);
    const msg = type === "resolved"
      ? `✅ CivicFlow Alert: Your complaint at "${location}" has been RESOLVED. Thank you for reporting. — CivicFlow Smart City`
      : `🚨 CivicFlow Alert: Your complaint at "${location}" has been escalated to CRITICAL priority. Officers have been notified. — CivicFlow Smart City`;
    toast({
      title: `📱 Simulated SMS → ${phone}`,
      description: msg,
      duration: 7000,
    });
  };

  const handleStatusUpdate = (status: string) => {
    updateStatusMutation.mutate(
      { id, data: { status } },
      {
        onSuccess: (updated) => {
          queryClient.setQueryData(getGetComplaintQueryKey(id), updated);
          queryClient.invalidateQueries({ queryKey: getListComplaintsQueryKey() });
          toast({ title: "Status Updated", description: `Complaint marked as ${status}` });
          if (status === "Resolved") {
            setTimeout(() => showSmsAlert("resolved", complaint.location), 600);
          }
        }
      }
    );
  };

  const handleSeverityUpdate = (severity: string) => {
    updateStatusMutation.mutate(
      { id, data: { severity } },
      {
        onSuccess: (updated) => {
          queryClient.setQueryData(getGetComplaintQueryKey(id), updated);
          queryClient.invalidateQueries({ queryKey: getListComplaintsQueryKey() });
          toast({ title: "Severity Updated", description: `Severity set to ${severity}` });
          if (severity === "Critical") {
            setTimeout(() => showSmsAlert("critical", complaint.location), 600);
          }
        }
      }
    );
  };

  const handleUpvote = () => {
    upvoteMutation.mutate(
      { id },
      {
        onSuccess: (updated) => {
          queryClient.setQueryData(getGetComplaintQueryKey(id), updated);
          toast({ title: "Upvoted", description: "Priority score increased." });
        }
      }
    );
  };

  const handleDelete = () => {
    if (confirm("Are you sure you want to delete this complaint?")) {
      deleteMutation.mutate(
        { id },
        {
          onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: getListComplaintsQueryKey() });
            toast({ title: "Deleted", description: "Complaint removed from system." });
            setLocation("/complaints");
          }
        }
      );
    }
  };

  const handleSimulateDuplicates = () => {
    toast({ title: "Simulating", description: "Generating 20 duplicates..." });
    simulateDuplicatesMutation.mutate(
      { data: { complaintId: id, count: 20 } },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getGetComplaintQueryKey(id) });
          toast({ title: "Duplicates Simulated", description: "Linked 20 duplicates and re-scored priority." });
        }
      }
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <div className="flex items-center gap-3 mb-2">
            <span className="font-mono text-muted-foreground">ID: #{complaint.id}</span>
            <span className={`px-2 py-0.5 rounded text-xs border uppercase tracking-wider font-bold ${getSeverityColor(complaint.severity)}`}>
              {complaint.severity}
            </span>
            <span className={`font-semibold text-sm ${getStatusColor(complaint.status)}`}>
              {complaint.status}
            </span>
            {complaint.isMaster && (
              <Badge variant="outline" className="bg-primary/10 text-primary border-primary/20">Master Thread</Badge>
            )}
          </div>
          <h1 className="text-3xl font-bold tracking-tight">{complaint.title}</h1>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={handleUpvote} disabled={upvoteMutation.isPending} className="border-primary/50 text-primary hover:bg-primary/10">
            <ArrowUpCircle className="w-4 h-4 mr-2" /> Upvote ({complaint.upvotes})
          </Button>
          <Button variant="outline" size="sm" onClick={handleSimulateDuplicates} disabled={simulateDuplicatesMutation.isPending} className="border-orange-500/50 text-orange-500 hover:bg-orange-500/10">
            <TestTube className="w-4 h-4 mr-2" /> Sim 20 Dups
          </Button>
          <Button variant="outline" size="sm" onClick={handleDelete} className="border-destructive/50 text-destructive hover:bg-destructive/10">
            <Trash2 className="w-4 h-4" />
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          <Card className="bg-card border-border">
            <CardHeader>
              <CardTitle>Report Details</CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="flex items-start gap-3">
                <MapPin className="w-5 h-5 text-muted-foreground mt-0.5 shrink-0" />
                <div>
                  <p className="font-medium">{complaint.location}</p>
                  <p className="text-sm text-muted-foreground flex items-center gap-2 mt-1">
                    <Calendar className="w-3 h-3" /> Reported {format(new Date(complaint.createdAt), "MMM d, yyyy HH:mm")}
                  </p>
                  {complaint.latitude && complaint.longitude && (
                    <p className="text-xs text-muted-foreground mt-1">
                      📍 {(complaint.latitude as number).toFixed(5)}, {(complaint.longitude as number).toFixed(5)}
                    </p>
                  )}
                </div>
              </div>

              {(complaint.latitude && complaint.longitude) && (
                <div>
                  <h3 className="font-medium text-sm text-muted-foreground mb-2">Location on Map</h3>
                  <LocationMapPicker
                    latitude={complaint.latitude as number}
                    longitude={complaint.longitude as number}
                    readonly
                    height="220px"
                  />
                </div>
              )}

              <Separator className="bg-border" />

              <div>
                <h3 className="font-medium text-sm text-muted-foreground mb-2">Description</h3>
                <p className="text-base whitespace-pre-wrap">{complaint.description}</p>
              </div>

              {complaint.imageBase64 && (
                <div>
                  <h3 className="font-medium text-sm text-muted-foreground mb-2">Attached Image</h3>
                  <div className="rounded-md border border-border overflow-hidden bg-background">
                    <img 
                      src={`data:${complaint.imageMimeType};base64,${complaint.imageBase64}`} 
                      alt="Complaint"
                      className="w-full max-h-[400px] object-contain" 
                    />
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          <Card className="bg-card border-border">
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2">
                <Activity className="w-5 h-5 text-primary" /> AI Analysis & Impact
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                <div className="space-y-1 p-3 rounded-md bg-background border border-border">
                  <div className="text-xs text-muted-foreground flex items-center gap-1">
                    <Building className="w-3 h-3" /> Department
                  </div>
                  <div className="font-medium text-sm">{complaint.department}</div>
                </div>
                <div className="space-y-1 p-3 rounded-md bg-background border border-border">
                  <div className="text-xs text-muted-foreground flex items-center gap-1">
                    <Users className="w-3 h-3" /> People Affected
                  </div>
                  <div className="font-medium text-sm">{complaint.peopleAffected}</div>
                </div>
                <div className="space-y-1 p-3 rounded-md bg-background border border-border">
                  <div className="text-xs text-muted-foreground flex items-center gap-1">
                    <Copy className="w-3 h-3" /> Linked Duplicates
                  </div>
                  <div className="font-medium text-sm">{complaint.duplicateCount}</div>
                </div>
                <div className="space-y-1 p-3 rounded-md bg-background border border-border md:col-span-3">
                  <div className="text-xs text-muted-foreground flex items-center gap-1">
                    <AlertTriangle className="w-3 h-3" /> Safety Risk Assessment
                  </div>
                  <div className="font-medium text-sm">{complaint.safetyRisk}</div>
                </div>
                <div className="space-y-1 p-3 rounded-md bg-background border border-border md:col-span-3">
                  <div className="text-xs text-muted-foreground flex items-center gap-1">
                    <AlertTriangle className="w-3 h-3" /> Environmental Risk Assessment
                  </div>
                  <div className="font-medium text-sm">{complaint.environmentalRisk}</div>
                </div>
              </div>
            </CardContent>
          </Card>

          {(complaint as unknown as Record<string, unknown>).environmentalImpactSummary && (
            <Card className="bg-green-500/5 border-green-500/20">
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-semibold flex items-center gap-2 text-green-400">
                  🌿 Environmental Impact Analysis
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-muted-foreground leading-relaxed">
                  {String((complaint as unknown as Record<string, unknown>).environmentalImpactSummary)}
                </p>
              </CardContent>
            </Card>
          )}
        </div>

        <div className="space-y-6">
          <Card className="bg-card border-primary/20 shadow-lg">
            <CardHeader className="bg-primary/5 pb-4 border-b border-border">
              <CardTitle className="text-xl flex justify-between items-center">
                Priority Score
                <span className="text-3xl font-black text-primary">{complaint.priorityScore}</span>
              </CardTitle>
              <CardDescription>Based on severity, impact, and duplicates</CardDescription>
            </CardHeader>
            <CardContent className="pt-6 space-y-4">
              <div className="space-y-2">
                <Label>Workflow Status</Label>
                <Select value={complaint.status} onValueChange={handleStatusUpdate} disabled={updateStatusMutation.isPending}>
                  <SelectTrigger className="bg-background">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Pending">Pending Review</SelectItem>
                    <SelectItem value="In Progress">In Progress</SelectItem>
                    <SelectItem value="Resolved">Resolved</SelectItem>
                    <SelectItem value="Closed">Closed</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label>Override Severity</Label>
                <Select value={complaint.severity} onValueChange={handleSeverityUpdate} disabled={updateStatusMutation.isPending}>
                  <SelectTrigger className="bg-background">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Critical">Critical</SelectItem>
                    <SelectItem value="High">High</SelectItem>
                    <SelectItem value="Medium">Medium</SelectItem>
                    <SelectItem value="Low">Low</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              
              <div className="pt-4 mt-2 border-t border-border text-xs text-muted-foreground space-y-1">
                <p>Last updated: {format(new Date(complaint.updatedAt), "MMM d, yyyy HH:mm")}</p>
                {complaint.masterComplaintId && (
                  <p>Child of master issue #{complaint.masterComplaintId}</p>
                )}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
