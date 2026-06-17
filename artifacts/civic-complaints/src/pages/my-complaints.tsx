import { useListComplaints } from "@workspace/api-client-react";
import { useAuth } from "@workspace/replit-auth-web";
import { Link } from "wouter";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { getSeverityColor, getStatusColor } from "@/lib/colors";
import { MapPin, LogIn, ClipboardList, Calendar, ArrowRight } from "lucide-react";
import { format } from "date-fns";

export function MyComplaints() {
  const { user, isAuthenticated, isLoading: authLoading, login } = useAuth();
  const { data: complaints, isLoading } = useListComplaints(
    { userId: user?.id },
    { query: { enabled: !!user?.id } }
  );

  if (authLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-10 w-64" />
        {[1, 2, 3].map(i => <Skeleton key={i} className="h-24" />)}
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <div className="flex flex-col items-center justify-center py-24 space-y-4">
        <ClipboardList className="w-16 h-16 text-muted-foreground" />
        <h2 className="text-2xl font-bold">My Reports</h2>
        <p className="text-muted-foreground text-center max-w-sm">
          Log in to view and track your submitted complaints.
        </p>
        <Button onClick={login} className="mt-4">
          <LogIn className="w-4 h-4 mr-2" /> Log in to view
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">My Reports</h1>
        <p className="text-muted-foreground mt-1">
          Complaints submitted by {user?.firstName || user?.email || "you"}.
        </p>
      </div>

      {isLoading ? (
        <div className="space-y-4">
          {[1, 2, 3].map(i => <Skeleton key={i} className="h-24" />)}
        </div>
      ) : !complaints?.length ? (
        <Card className="bg-card/50">
          <CardContent className="flex flex-col items-center justify-center py-16 space-y-4">
            <ClipboardList className="w-12 h-12 text-muted-foreground" />
            <p className="text-muted-foreground">You haven't submitted any complaints yet.</p>
            <Link href="/complaints/new">
              <Button variant="outline">Submit your first complaint</Button>
            </Link>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {complaints.map(complaint => (
            <Card key={complaint.id} className="bg-card/50 hover:bg-card transition-colors">
              <CardContent className="p-4">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1 flex-wrap">
                      <Badge className={getSeverityColor(complaint.severity)} variant="outline">
                        {complaint.severity}
                      </Badge>
                      <Badge className={getStatusColor(complaint.status)} variant="outline">
                        {complaint.status}
                      </Badge>
                      <span className="text-xs text-muted-foreground">#{complaint.id}</span>
                    </div>
                    <h3 className="font-semibold text-sm truncate">{complaint.title}</h3>
                    <div className="flex items-center gap-3 mt-1 text-xs text-muted-foreground flex-wrap">
                      <span className="flex items-center gap-1">
                        <MapPin className="w-3 h-3" /> {complaint.location}
                      </span>
                      <span className="flex items-center gap-1">
                        <Calendar className="w-3 h-3" />
                        {format(new Date(complaint.createdAt), "MMM d, yyyy")}
                      </span>
                      <span className="text-primary font-medium">Score: {Math.round(complaint.priorityScore)}</span>
                    </div>
                  </div>
                  <Link href={`/complaints/${complaint.id}`}>
                    <Button variant="ghost" size="sm">
                      <ArrowRight className="w-4 h-4" />
                    </Button>
                  </Link>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
