import { useState, useEffect } from "react";
import AppLayout from "@/components/AppLayout";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Activity } from "lucide-react";
import { format } from "date-fns";
import { fr } from "date-fns/locale";

interface AppEvent {
  id: string;
  org_id: string;
  type: string;
  level: string;
  message: string;
  metadata: any;
  created_at: string;
}

const levelColors: Record<string, string> = {
  info: "bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200",
  warn: "bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200",
  error: "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200",
};

export default function PlatformOps() {
  const [events, setEvents] = useState<AppEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterLevel, setFilterLevel] = useState("all");

  useEffect(() => {
    const fetch = async () => {
      setLoading(true);
      let query = supabase
        .from("app_events")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(100);

      if (filterLevel !== "all") query = query.eq("level", filterLevel);

      const { data } = await query;
      if (data) setEvents(data as AppEvent[]);
      setLoading(false);
    };
    fetch();
  }, [filterLevel]);

  return (
    <AppLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold">Ops & Monitoring</h1>
            <p className="text-muted-foreground">Événements globaux de la plateforme</p>
          </div>
          <Select value={filterLevel} onValueChange={setFilterLevel}>
            <SelectTrigger className="w-32"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Tous</SelectItem>
              <SelectItem value="info">Info</SelectItem>
              <SelectItem value="warn">Warn</SelectItem>
              <SelectItem value="error">Error</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {loading ? (
          <div className="space-y-3">{[1,2,3,4,5].map(i => <Skeleton key={i} className="h-12 w-full" />)}</div>
        ) : events.length === 0 ? (
          <Card>
            <CardContent className="py-12 text-center text-muted-foreground">
              <Activity className="w-12 h-12 mx-auto mb-4 opacity-50" />
              <p>Aucun événement</p>
            </CardContent>
          </Card>
        ) : (
          <Card>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Niveau</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Message</TableHead>
                  <TableHead>Org</TableHead>
                  <TableHead>Date</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {events.map(e => (
                  <TableRow key={e.id}>
                    <TableCell><Badge className={levelColors[e.level] || ""}>{e.level}</Badge></TableCell>
                    <TableCell className="font-mono text-sm">{e.type}</TableCell>
                    <TableCell className="max-w-xs truncate">{e.message}</TableCell>
                    <TableCell className="text-sm font-mono">{e.org_id?.slice(0, 8) || "—"}</TableCell>
                    <TableCell className="text-sm whitespace-nowrap">
                      {format(new Date(e.created_at), "dd/MM HH:mm", { locale: fr })}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Card>
        )}
      </div>
    </AppLayout>
  );
}
