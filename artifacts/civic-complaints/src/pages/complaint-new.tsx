import { useState, useRef, useCallback } from "react";
import { useLocation } from "wouter";
import { useCreateComplaint, useAnalyzeComplaintText, useAnalyzeComplaintImage } from "@workspace/api-client-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Brain, Upload, Image as ImageIcon, MapPin, Send, Zap, Loader2, TestTube, CheckCircle2, Leaf } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { LocationMapPicker } from "@/components/location-map";

export function ComplaintNew() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [aiJustFilled, setAiJustFilled] = useState(false);

  const [form, setForm] = useState({
    title: "",
    description: "",
    location: "",
    latitude: null as number | null,
    longitude: null as number | null,
    category: "",
    severity: "",
    department: "",
    peopleAffected: 0,
    safetyRisk: "",
    environmentalRisk: "",
    environmentalImpactSummary: "",
    priorityScore: 0,
    imageBase64: "",
    imageMimeType: "",
  });
  const [isGeocodingLocation, setIsGeocodingLocation] = useState(false);

  const createMutation = useCreateComplaint();
  const analyzeTextMutation = useAnalyzeComplaintText();
  const analyzeImageMutation = useAnalyzeComplaintImage();

  const handleInputChange = (field: string, value: unknown) => {
    setForm(prev => ({ ...prev, [field]: value }));
  };

  const handleMapLocationSelect = (lat: number, lng: number, address: string) => {
    setForm(prev => ({
      ...prev,
      latitude: lat,
      longitude: lng,
      location: address || prev.location,
    }));
    toast({ title: "Location pinned", description: address || `${lat.toFixed(4)}, ${lng.toFixed(4)}` });
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      const base64 = event.target?.result as string;
      const base64Data = base64.split(",")[1];
      setForm(prev => ({ ...prev, imageBase64: base64Data, imageMimeType: file.type }));
    };
    reader.readAsDataURL(file);
  };

  const applyAiResult = (result: {
    title?: string; description?: string; category?: string; severity?: string;
    department?: string; peopleAffected?: number; safetyRisk?: string;
    environmentalRisk?: string; environmentalImpactSummary?: string; priorityScore?: number;
  }, extras?: Partial<typeof form>) => {
    setForm(prev => ({
      ...prev,
      ...extras,
      title: result.title ?? prev.title,
      description: result.description ?? prev.description,
      category: result.category ?? prev.category,
      severity: result.severity ?? prev.severity,
      department: result.department ?? prev.department,
      peopleAffected: result.peopleAffected ?? prev.peopleAffected,
      safetyRisk: result.safetyRisk ?? prev.safetyRisk,
      environmentalRisk: result.environmentalRisk ?? prev.environmentalRisk,
      environmentalImpactSummary: result.environmentalImpactSummary ?? prev.environmentalImpactSummary,
      priorityScore: result.priorityScore ?? prev.priorityScore,
    }));
    setAiJustFilled(true);
    setTimeout(() => setAiJustFilled(false), 3000);
  };

  const geocodeLocationText = useCallback(async (locationText: string) => {
    if (!locationText || locationText.length < 4) return;
    setIsGeocodingLocation(true);
    try {
      const resp = await fetch(
        `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(locationText)}&format=json&limit=1`,
        { headers: { "Accept-Language": "en" } }
      );
      const data = await resp.json();
      if (data?.length > 0) {
        const { lat, lon, display_name } = data[0];
        const latNum = parseFloat(lat);
        const lngNum = parseFloat(lon);
        const shortAddr = display_name.split(",").slice(0, 3).join(", ");
        setForm(prev => ({ ...prev, latitude: latNum, longitude: lngNum, location: shortAddr }));
        toast({ title: "📍 Location geocoded", description: shortAddr });
      }
    } catch {
      // silently ignore geocoding failures
    } finally {
      setIsGeocodingLocation(false);
    }
  }, []);

  const handleTextAnalysis = () => {
    if (!form.description) {
      toast({ title: "Error", description: "Please enter a description first", variant: "destructive" });
      return;
    }
    analyzeTextMutation.mutate(
      { data: { text: form.description, location: form.location } },
      {
        onSuccess: (result) => {
          applyAiResult(result);
          toast({ title: "✓ AI Analysis Complete", description: "Form fields auto-populated from your description." });
        },
        onError: () => {
          toast({ title: "Error", description: "AI analysis failed. Check your API key.", variant: "destructive" });
        },
      }
    );
  };

  const handleImageAnalysis = () => {
    if (!form.imageBase64) {
      toast({ title: "Error", description: "Please upload an image first", variant: "destructive" });
      return;
    }
    analyzeImageMutation.mutate(
      { data: { imageBase64: form.imageBase64, mimeType: form.imageMimeType, location: form.location } },
      {
        onSuccess: (result) => {
          applyAiResult(result);
          toast({ title: "✓ Image Analysis Complete", description: "Form fields auto-populated from image." });
        },
        onError: () => {
          toast({ title: "Error", description: "Image analysis failed.", variant: "destructive" });
        },
      }
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title || !form.location) {
      toast({ title: "Validation Error", description: "Title and Location are required.", variant: "destructive" });
      return;
    }
    createMutation.mutate(
      {
        data: {
          title: form.title,
          description: form.description,
          location: form.location,
          category: form.category || undefined,
          severity: form.severity || undefined,
          department: form.department || undefined,
          peopleAffected: form.peopleAffected || undefined,
          safetyRisk: form.safetyRisk || undefined,
          environmentalRisk: form.environmentalRisk || undefined,
          priorityScore: form.priorityScore || undefined,
          latitude: form.latitude ?? undefined,
          longitude: form.longitude ?? undefined,
          imageBase64: form.imageBase64 || undefined,
          imageMimeType: form.imageMimeType || undefined,
        },
      },
      {
        onSuccess: (complaint) => {
          toast({ title: "✓ Complaint Submitted", description: "Your complaint has been logged and is pending review." });
          setLocation(`/complaints/${complaint.id}`);
        },
        onError: () => {
          toast({ title: "Error", description: "Failed to submit complaint.", variant: "destructive" });
        },
      }
    );
  };

  const simulateWaterLeak = () => {
    const simDesc = "Water pipeline burst near school on 5th Avenue. Road flooded and residents have been without water for 6 hours.";
    const simLoc = "Downtown 5th Ave";
    setForm(prev => ({ ...prev, description: simDesc, location: simLoc }));
    toast({ title: "Simulating...", description: "Running AI analysis on water leak scenario..." });
    analyzeTextMutation.mutate(
      { data: { text: simDesc, location: simLoc } },
      {
        onSuccess: (result) => {
          applyAiResult(result, { description: simDesc, location: simLoc });
          toast({ title: "✓ Simulation Complete", description: "All fields auto-populated." });
        },
      }
    );
  };

  const simulatePotholeImage = () => {
    const mockBase64 = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=";
    const simLoc = "MG Road, Northbound";
    setForm(prev => ({ ...prev, imageBase64: mockBase64, imageMimeType: "image/png", location: simLoc }));
    toast({ title: "Simulating...", description: "Running AI image analysis on pothole report..." });
    analyzeImageMutation.mutate(
      { data: { imageBase64: mockBase64, mimeType: "image/png", location: simLoc } },
      {
        onSuccess: (result) => {
          applyAiResult(result, { imageBase64: mockBase64, imageMimeType: "image/png", location: simLoc });
          toast({ title: "✓ Simulation Complete", description: "All fields auto-populated." });
        },
      }
    );
  };

  const isAnyPending = analyzeTextMutation.isPending || analyzeImageMutation.isPending;

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Submit Issue</h1>
        <p className="text-muted-foreground mt-1">Report a civic issue — use AI to auto-categorize from image or text.</p>
      </div>

      <div className="flex gap-2 flex-wrap">
        <Button variant="outline" size="sm" onClick={simulateWaterLeak} disabled={isAnyPending}
          className="border-primary/50 text-primary hover:bg-primary/10">
          <TestTube className="w-4 h-4 mr-2" /> Simulate Water Leak
        </Button>
        <Button variant="outline" size="sm" onClick={simulatePotholeImage} disabled={isAnyPending}
          className="border-orange-500/50 text-orange-500 hover:bg-orange-500/10">
          <TestTube className="w-4 h-4 mr-2" /> Simulate Pothole Image
        </Button>
      </div>

      <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Left column */}
        <div className="space-y-6">
          {/* Location & Map */}
          <Card className="bg-card/50">
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <MapPin className="w-5 h-5 text-primary" /> Location
              </CardTitle>
              <CardDescription>Click on the map to pin the exact location</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <LocationMapPicker
                latitude={form.latitude}
                longitude={form.longitude}
                onLocationSelect={handleMapLocationSelect}
                height="200px"
              />
              <div className="space-y-1">
                <Label>Location address</Label>
                <div className="relative">
                  <Input
                    placeholder="Type an address then press Enter, or click the map"
                    value={form.location}
                    onChange={e => handleInputChange("location", e.target.value)}
                    onBlur={e => geocodeLocationText(e.target.value)}
                    onKeyDown={e => { if (e.key === "Enter") { e.preventDefault(); geocodeLocationText(form.location); } }}
                    className="bg-background text-sm pr-8"
                  />
                  {isGeocodingLocation && (
                    <Loader2 className="absolute right-2 top-2.5 w-4 h-4 animate-spin text-muted-foreground" />
                  )}
                </div>
                {form.latitude && form.longitude && (
                  <p className="text-xs text-muted-foreground">
                    📍 {form.latitude.toFixed(5)}, {form.longitude.toFixed(5)}
                  </p>
                )}
              </div>
              <div className="space-y-1">
                <Label>Description</Label>
                <Textarea
                  placeholder="Describe the issue in detail..."
                  value={form.description}
                  onChange={e => handleInputChange("description", e.target.value)}
                  className="h-28 bg-background"
                />
                <Button
                  type="button"
                  variant="secondary"
                  className="w-full mt-1 bg-primary/10 text-primary hover:bg-primary/20"
                  onClick={handleTextAnalysis}
                  disabled={analyzeTextMutation.isPending}
                >
                  {analyzeTextMutation.isPending
                    ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Analyzing...</>
                    : <><Brain className="w-4 h-4 mr-2" /> Auto-fill from Text</>}
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* Image Evidence */}
          <Card className="bg-card/50">
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <ImageIcon className="w-5 h-5 text-primary" /> Image Evidence
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <input type="file" ref={fileInputRef} className="hidden" accept="image/*" onChange={handleFileChange} />
              {form.imageBase64 ? (
                <div className="relative aspect-video rounded-md overflow-hidden border border-border">
                  <img
                    src={`data:${form.imageMimeType};base64,${form.imageBase64}`}
                    alt="Preview"
                    className="w-full h-full object-cover"
                  />
                  <Button
                    type="button" variant="destructive" size="sm"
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
                  <span className="text-sm">Click to upload image</span>
                </div>
              )}
              <Button
                type="button"
                variant="secondary"
                className="w-full bg-primary/10 text-primary hover:bg-primary/20"
                onClick={handleImageAnalysis}
                disabled={!form.imageBase64 || analyzeImageMutation.isPending}
              >
                {analyzeImageMutation.isPending
                  ? <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Analyzing...</>
                  : <><Zap className="w-4 h-4 mr-2" /> Analyze Image & Auto-fill</>}
              </Button>
            </CardContent>
          </Card>
        </div>

        {/* Right column — Structured data */}
        <div className="space-y-6">
          <Card className={`bg-card border-primary/20 shadow-lg transition-all ${aiJustFilled ? "ring-2 ring-primary/40" : ""}`}>
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                Structured Data
                {aiJustFilled && <CheckCircle2 className="w-4 h-4 text-green-500 animate-pulse" />}
              </CardTitle>
              <CardDescription>
                {aiJustFilled ? "✓ AI auto-populated these fields" : "AI auto-filled or manually entered"}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-1">
                <Label>Title *</Label>
                <Input
                  value={form.title}
                  onChange={e => handleInputChange("title", e.target.value)}
                  placeholder="Short descriptive title"
                  className="bg-background font-medium"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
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
                <div className="space-y-1">
                  <Label>Category</Label>
                  <Select value={form.category} onValueChange={v => handleInputChange("category", v)}>
                    <SelectTrigger className="bg-background">
                      <SelectValue placeholder="Select..." />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Roads">Roads</SelectItem>
                      <SelectItem value="Water Infrastructure">Water Infrastructure</SelectItem>
                      <SelectItem value="Sanitation">Sanitation</SelectItem>
                      <SelectItem value="Public Safety">Public Safety</SelectItem>
                      <SelectItem value="Electricity">Electricity</SelectItem>
                      <SelectItem value="Parks & Recreation">Parks & Recreation</SelectItem>
                      <SelectItem value="General">General</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="space-y-1">
                <Label>Department</Label>
                <Input
                  value={form.department}
                  onChange={e => handleInputChange("department", e.target.value)}
                  placeholder="e.g. Municipal Water Department"
                  className="bg-background"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <Label>People Affected</Label>
                  <Input
                    type="number"
                    min={0}
                    value={form.peopleAffected}
                    onChange={e => handleInputChange("peopleAffected", parseInt(e.target.value) || 0)}
                    className="bg-background"
                  />
                </div>
                <div className="space-y-1">
                  <Label>Priority Score</Label>
                  <Input
                    type="number"
                    min={0}
                    max={100}
                    value={form.priorityScore}
                    onChange={e => handleInputChange("priorityScore", parseFloat(e.target.value) || 0)}
                    className="bg-background"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <Label>Safety Risk</Label>
                  <Select value={form.safetyRisk} onValueChange={v => handleInputChange("safetyRisk", v)}>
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
                <div className="space-y-1">
                  <Label>Environmental Risk</Label>
                  <Select value={form.environmentalRisk} onValueChange={v => handleInputChange("environmentalRisk", v)}>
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
              </div>

              {form.environmentalImpactSummary && (
                <div className="space-y-1">
                  <Label className="flex items-center gap-1.5">
                    <Leaf className="w-3.5 h-3.5 text-green-500" /> Environmental Impact
                  </Label>
                  <p className="text-xs text-muted-foreground bg-green-500/5 border border-green-500/20 rounded-md p-2.5 leading-relaxed">
                    {form.environmentalImpactSummary}
                  </p>
                </div>
              )}
            </CardContent>
            <CardFooter>
              <Button type="submit" className="w-full text-lg h-12" disabled={createMutation.isPending}>
                {createMutation.isPending
                  ? <><Loader2 className="w-5 h-5 mr-2 animate-spin" /> Submitting...</>
                  : <><Send className="w-5 h-5 mr-2" /> Submit to CivicFlow</>}
              </Button>
            </CardFooter>
          </Card>
        </div>
      </form>
    </div>
  );
}
