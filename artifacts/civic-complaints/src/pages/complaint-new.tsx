import { useState, useRef } from "react";
import { useLocation } from "wouter";
import { useCreateComplaint, useAnalyzeComplaintText, useAnalyzeComplaintImage } from "@workspace/api-client-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Brain, Upload, Image as ImageIcon, MapPin, Send, Zap, Loader2, TestTube } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

export function ComplaintNew() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [form, setForm] = useState({
    title: "",
    description: "",
    location: "",
    category: "",
    severity: "",
    department: "",
    peopleAffected: 0,
    safetyRisk: "",
    environmentalRisk: "",
    priorityScore: 0,
    imageBase64: "",
    imageMimeType: "",
  });

  const createMutation = useCreateComplaint();
  const analyzeTextMutation = useAnalyzeComplaintText();
  const analyzeImageMutation = useAnalyzeComplaintImage();

  const handleInputChange = (field: string, value: any) => {
    setForm(prev => ({ ...prev, [field]: value }));
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const base64 = event.target?.result as string;
      const base64Data = base64.split(',')[1];
      
      setForm(prev => ({ 
        ...prev, 
        imageBase64: base64Data,
        imageMimeType: file.type 
      }));
    };
    reader.readAsDataURL(file);
  };

  const handleTextAnalysis = () => {
    if (!form.description) {
      toast({ title: "Error", description: "Please enter a description to analyze", variant: "destructive" });
      return;
    }
    
    analyzeTextMutation.mutate(
      { data: { text: form.description, location: form.location } },
      {
        onSuccess: (result) => {
          setForm(prev => ({
            ...prev,
            title: result.title,
            description: result.description,
            category: result.category,
            severity: result.severity,
            department: result.department,
            peopleAffected: result.peopleAffected,
            safetyRisk: result.safetyRisk,
            environmentalRisk: result.environmentalRisk,
            priorityScore: result.priorityScore,
          }));
          toast({ title: "Analysis Complete", description: "Form auto-populated based on text description." });
        },
        onError: () => {
          toast({ title: "Error", description: "Failed to analyze text", variant: "destructive" });
        }
      }
    );
  };

  const handleImageAnalysis = () => {
    if (!form.imageBase64) {
      toast({ title: "Error", description: "Please upload an image to analyze", variant: "destructive" });
      return;
    }

    analyzeImageMutation.mutate(
      { data: { imageBase64: form.imageBase64, mimeType: form.imageMimeType, location: form.location } },
      {
        onSuccess: (result) => {
          setForm(prev => ({
            ...prev,
            title: result.title,
            description: result.description,
            category: result.category,
            severity: result.severity,
            department: result.department,
            peopleAffected: result.peopleAffected,
            safetyRisk: result.safetyRisk,
            environmentalRisk: result.environmentalRisk,
            priorityScore: result.priorityScore,
          }));
          toast({ title: "Analysis Complete", description: "Form auto-populated based on image." });
        },
        onError: () => {
          toast({ title: "Error", description: "Failed to analyze image", variant: "destructive" });
        }
      }
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title || !form.location) {
      toast({ title: "Error", description: "Title and Location are required.", variant: "destructive" });
      return;
    }

    createMutation.mutate(
      { data: form },
      {
        onSuccess: (complaint) => {
          toast({ title: "Success", description: "Complaint submitted successfully." });
          setLocation(`/complaints/${complaint.id}`);
        },
        onError: () => {
          toast({ title: "Error", description: "Failed to submit complaint.", variant: "destructive" });
        }
      }
    );
  };

  const simulateWaterLeak = () => {
    const simDesc = "Water pipeline burst near school. Road flooded. Residents without water.";
    const simLoc = "Downtown 5th Ave";
    setForm(prev => ({ ...prev, description: simDesc, location: simLoc }));
    toast({ title: "Simulating", description: "Running text analysis on water leak scenario..." });
    analyzeTextMutation.mutate(
      { data: { text: simDesc, location: simLoc } },
      {
        onSuccess: (result) => {
          setForm(prev => ({
            ...prev,
            description: simDesc,
            location: simLoc,
            title: result.title,
            category: result.category,
            severity: result.severity,
            department: result.department,
            peopleAffected: result.peopleAffected,
            safetyRisk: result.safetyRisk,
            environmentalRisk: result.environmentalRisk,
            priorityScore: result.priorityScore,
          }));
        }
      }
    );
  };

  const simulatePotholeImage = () => {
    const mockBase64 = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=";
    const simLoc = "Route 66 Northbound";
    setForm(prev => ({ ...prev, imageBase64: mockBase64, imageMimeType: "image/png", location: simLoc }));
    toast({ title: "Simulating", description: "Running image analysis on pothole report..." });
    analyzeImageMutation.mutate(
      { data: { imageBase64: mockBase64, mimeType: "image/png", location: simLoc } },
      {
        onSuccess: (result) => {
          setForm(prev => ({
            ...prev,
            imageBase64: mockBase64,
            imageMimeType: "image/png",
            location: simLoc,
            title: result.title,
            description: result.description,
            category: result.category,
            severity: result.severity,
            department: result.department,
            peopleAffected: result.peopleAffected,
            safetyRisk: result.safetyRisk,
            environmentalRisk: result.environmentalRisk,
            priorityScore: result.priorityScore,
          }));
        }
      }
    );
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Submit Issue</h1>
        <p className="text-muted-foreground mt-1">Report a civic issue or use AI to auto-categorize from image/text.</p>
      </div>

      <div className="flex gap-2">
        <Button variant="outline" size="sm" onClick={simulateWaterLeak} className="border-primary/50 text-primary hover:bg-primary/10">
          <TestTube className="w-4 h-4 mr-2" /> Simulate Water Leak Text
        </Button>
        <Button variant="outline" size="sm" onClick={simulatePotholeImage} className="border-orange-500/50 text-orange-500 hover:bg-orange-500/10">
          <TestTube className="w-4 h-4 mr-2" /> Simulate Pothole Image Report
        </Button>
      </div>

      <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="space-y-6">
          <Card className="bg-card/50">
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <MapPin className="w-5 h-5 text-primary" /> Location & Context
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label>Location</Label>
                <Input 
                  placeholder="e.g. 123 Main St, Central District" 
                  value={form.location}
                  onChange={e => handleInputChange("location", e.target.value)}
                  className="bg-background"
                />
              </div>
              <div className="space-y-2">
                <Label>Description</Label>
                <Textarea 
                  placeholder="Describe the issue in detail..." 
                  value={form.description}
                  onChange={e => handleInputChange("description", e.target.value)}
                  className="h-32 bg-background"
                />
                <Button 
                  type="button" 
                  variant="secondary" 
                  className="w-full mt-2 bg-primary/10 text-primary hover:bg-primary/20"
                  onClick={handleTextAnalysis}
                  disabled={analyzeTextMutation.isPending}
                >
                  {analyzeTextMutation.isPending ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Brain className="w-4 h-4 mr-2" />}
                  Auto-fill from Text
                </Button>
              </div>
            </CardContent>
          </Card>

          <Card className="bg-card/50">
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <ImageIcon className="w-5 h-5 text-primary" /> Image Evidence
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <input 
                type="file" 
                ref={fileInputRef} 
                className="hidden" 
                accept="image/*"
                onChange={handleFileChange}
              />
              {form.imageBase64 ? (
                <div className="relative aspect-video rounded-md overflow-hidden border border-border">
                  <img 
                    src={`data:${form.imageMimeType};base64,${form.imageBase64}`} 
                    alt="Preview" 
                    className="w-full h-full object-cover"
                  />
                  <Button 
                    type="button"
                    variant="destructive" 
                    size="sm" 
                    className="absolute top-2 right-2"
                    onClick={() => setForm(prev => ({ ...prev, imageBase64: "", imageMimeType: "" }))}
                  >
                    Clear
                  </Button>
                </div>
              ) : (
                <div 
                  className="border-2 border-dashed border-border rounded-md aspect-video flex flex-col items-center justify-center text-muted-foreground hover:bg-muted/50 cursor-pointer transition-colors bg-background"
                  onClick={() => fileInputRef.current?.click()}
                >
                  <Upload className="w-8 h-8 mb-2" />
                  <span>Click to upload image</span>
                </div>
              )}
              
              <Button 
                type="button" 
                variant="secondary" 
                className="w-full bg-primary/10 text-primary hover:bg-primary/20"
                onClick={handleImageAnalysis}
                disabled={!form.imageBase64 || analyzeImageMutation.isPending}
              >
                {analyzeImageMutation.isPending ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Zap className="w-4 h-4 mr-2" />}
                Analyze Image & Auto-fill
              </Button>
            </CardContent>
          </Card>
        </div>

        <div className="space-y-6">
          <Card className="bg-card border-primary/20 shadow-lg">
            <CardHeader>
              <CardTitle className="text-lg">Structured Data</CardTitle>
              <CardDescription>AI auto-filled or manually entered</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label>Title</Label>
                <Input 
                  value={form.title}
                  onChange={e => handleInputChange("title", e.target.value)}
                  className="bg-background font-medium"
                />
              </div>
              
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Severity</Label>
                  <Select value={form.severity} onValueChange={v => handleInputChange("severity", v)}>
                    <SelectTrigger className="bg-background">
                      <SelectValue placeholder="Select..." />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Critical">Critical</SelectItem>
                      <SelectItem value="High">High</SelectItem>
                      <SelectItem value="Medium">Medium</SelectItem>
                      <SelectItem value="Low">Low</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Department</Label>
                  <Input 
                    value={form.department}
                    onChange={e => handleInputChange("department", e.target.value)}
                    className="bg-background"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Category</Label>
                  <Input 
                    value={form.category}
                    onChange={e => handleInputChange("category", e.target.value)}
                    className="bg-background"
                  />
                </div>
                <div className="space-y-2">
                  <Label>People Affected</Label>
                  <Input 
                    type="number"
                    value={form.peopleAffected}
                    onChange={e => handleInputChange("peopleAffected", parseInt(e.target.value) || 0)}
                    className="bg-background"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label>Safety Risk</Label>
                <Input 
                  value={form.safetyRisk}
                  onChange={e => handleInputChange("safetyRisk", e.target.value)}
                  className="bg-background text-sm"
                />
              </div>

              <div className="space-y-2">
                <Label>Environmental Risk</Label>
                <Input 
                  value={form.environmentalRisk}
                  onChange={e => handleInputChange("environmentalRisk", e.target.value)}
                  className="bg-background text-sm"
                />
              </div>

              <div className="pt-4 border-t border-border mt-4 flex items-center justify-between">
                <Label className="text-base">Calculated Priority Score</Label>
                <div className="text-3xl font-bold text-primary">{form.priorityScore}</div>
              </div>
            </CardContent>
            <CardFooter>
              <Button type="submit" className="w-full text-lg h-12" disabled={createMutation.isPending}>
                {createMutation.isPending ? <Loader2 className="w-5 h-5 mr-2 animate-spin" /> : <Send className="w-5 h-5 mr-2" />}
                Submit to Command Center
              </Button>
            </CardFooter>
          </Card>
        </div>
      </form>
    </div>
  );
}
