import { getSession } from "@/lib/auth";
import { getSettings, maintenanceCopy } from "@/lib/settings";
import { getWalletBalance } from "@/lib/services/wallet";
import { Header } from "@/components/store/header";
import { SiteFooter } from "@/components/store/footer";
import { MaintenancePage } from "@/components/store/maintenance-page";

export default async function StoreLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [{ user }, settings] = await Promise.all([getSession(), getSettings()]);
  if (settings.maintenanceMode) {
    return (
      <MaintenancePage
        comingSoon={settings.maintenanceKind === "coming_soon"}
        copy={maintenanceCopy(settings)}
        storeName={settings.storeName}
        supportUrl={settings.supportUrl}
      />
    );
  }
  const balance = user ? await getWalletBalance(user.id) : 0;

  return (
    <div className="min-h-screen bg-gradient-to-b from-orange-100/70 via-white to-white">
      <Header user={user} balance={balance} supportUrl={settings.supportUrl} />
      <main>{children}</main>
      <SiteFooter />
    </div>
  );
}
