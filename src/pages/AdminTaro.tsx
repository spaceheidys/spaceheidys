import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Loader2 } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { useSectionContent } from "@/hooks/useSectionContent";
import AdminTopNav from "@/components/admin/AdminTopNav";
import TaroGridAdmin from "@/components/admin/TaroGridAdmin";
import { BgSection } from "@/pages/AdminMainLvlup";

const AdminTaro = () => {
  const { user, isAdmin, loading } = useAuth();
  const navigate = useNavigate();
  const { get, update, loading: contentLoading } = useSectionContent();

  useEffect(() => {
    if (!loading && !user) navigate("/admin/login");
  }, [loading, user, navigate]);

  if (loading || contentLoading) {
    return <div className="min-h-screen bg-background flex items-center justify-center"><Loader2 className="animate-spin text-muted-foreground" size={20} /></div>;
  }
  if (!isAdmin) {
    return <div className="min-h-screen bg-background flex items-center justify-center"><p className="font-display text-xs tracking-widest uppercase text-muted-foreground">Access denied</p></div>;
  }
  return (
    <div className="min-h-screen bg-background">
      <AdminTopNav current="taro" userId={user?.id} />
      <main className="px-3 sm:px-8 py-8 max-w-3xl mx-auto space-y-6">
        <BgSection storageKey="taro_bg" title="TARO Screen (opens after three cards are placed)" get={get} update={update} />
        <TaroGridAdmin get={get} update={update} />
      </main>
    </div>
  );
};

export default AdminTaro;
