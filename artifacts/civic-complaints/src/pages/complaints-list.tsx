import { useState } from "react";
import { useListComplaints } from "@workspace/api-client-react";
import { Link } from "wouter";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { getSeverityColor, getStatusColor } from "@/lib/colors";
import { Search, MapPin, Users, Copy, ArrowUpCircle } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";

export function ComplaintsList() {
  const [status, setStatus] = useState<string>("all");
  const [severity, setSeverity] = useState<string>("all");
  
  const queryParams: any = {};
  if (status !== "all") queryParams.status = status;
  if (severity !== "all") queryParams.severity = severity;

  const { data: complaints, isLoading } = useListComplaints(queryParams);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-end gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">All Complaints</h1>
          <p className="text-muted-foreground mt-1">Manage and prioritize civic issues.</p>
        </div>
      </div>

      <Card className="p-4 border-border bg-card/50">
        <div className="flex flex-col sm:flex-row gap-4">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
            <Input className="pl-9 bg-background" placeholder="Search by ID or title..." />
          </div>
          <Select value={status} onValueChange={setStatus}>
            <SelectTrigger className="w-full sm:w-[180px] bg-background">
              <SelectValue placeholder="Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Statuses</SelectItem>
              <SelectItem value="Pending">Pending</SelectItem>
              <SelectItem value="In Progress">In Progress</SelectItem>
              <SelectItem value="Resolved">Resolved</SelectItem>
              <SelectItem value="Closed">Closed</SelectItem>
            </SelectContent>
          </Select>
          <Select value={severity} onValueChange={setSeverity}>
            <SelectTrigger className="w-full sm:w-[180px] bg-background">
              <SelectValue placeholder="Severity" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Severities</SelectItem>
              <SelectItem value="Critical">Critical</SelectItem>
              <SelectItem value="High">High</SelectItem>
              <SelectItem value="Medium">Medium</SelectItem>
              <SelectItem value="Low">Low</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </Card>

      <Card className="border-border bg-card overflow-hidden">
        {isLoading ? (
          <div className="p-6 space-y-4">
            {[1, 2, 3, 4, 5].map(i => <Skeleton key={i} className="h-12 w-full" />)}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader className="bg-secondary/50">
                <TableRow>
                  <TableHead className="w-[100px]">ID / Score</TableHead>
                  <TableHead>Issue</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Department</TableHead>
                  <TableHead className="text-right">Impact</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {complaints?.map((complaint) => (
                  <TableRow key={complaint.id} className="hover:bg-muted/50 cursor-pointer transition-colors">
                    <TableCell>
                      <Link href={`/complaints/${complaint.id}`} className="block">
                        <div className="font-mono text-xs text-muted-foreground mb-1">#{complaint.id}</div>
                        <div className="font-bold text-lg">{complaint.priorityScore}</div>
                      </Link>
                    </TableCell>
                    <TableCell>
                      <Link href={`/complaints/${complaint.id}`} className="block">
                        <div className="font-semibold mb-1">{complaint.title}</div>
                        <div className="flex items-center gap-3 text-xs">
                          <span className={`px-2 py-0.5 rounded border uppercase tracking-wider font-bold ${getSeverityColor(complaint.severity)}`}>
                            {complaint.severity}
                          </span>
                          <span className="text-muted-foreground flex items-center gap-1">
                            <MapPin className="h-3 w-3" />
                            {complaint.location.split(',')[0]}
                          </span>
                        </div>
                      </Link>
                    </TableCell>
                    <TableCell>
                      <Link href={`/complaints/${complaint.id}`} className="block">
                        <span className={`font-semibold text-sm ${getStatusColor(complaint.status)}`}>
                          {complaint.status}
                        </span>
                      </Link>
                    </TableCell>
                    <TableCell>
                      <Link href={`/complaints/${complaint.id}`} className="block">
                        <span className="text-sm">{complaint.department}</span>
                      </Link>
                    </TableCell>
                    <TableCell className="text-right">
                      <Link href={`/complaints/${complaint.id}`} className="block space-y-2">
                        <div className="flex justify-end gap-3 text-xs text-muted-foreground">
                          <span className="flex items-center gap-1" title="People Affected">
                            <Users className="h-3 w-3" /> {complaint.peopleAffected}
                          </span>
                          {complaint.duplicateCount > 0 && (
                            <span className="flex items-center gap-1" title="Duplicates">
                              <Copy className="h-3 w-3" /> {complaint.duplicateCount}
                            </span>
                          )}
                          <span className="flex items-center gap-1 text-primary" title="Upvotes">
                            <ArrowUpCircle className="h-3 w-3" /> {complaint.upvotes}
                          </span>
                        </div>
                      </Link>
                    </TableCell>
                  </TableRow>
                ))}
                {complaints?.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={5} className="h-32 text-center text-muted-foreground">
                      No complaints found matching your criteria.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
        )}
      </Card>
    </div>
  );
}
