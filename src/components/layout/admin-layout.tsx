import { Link, useMatchRoute } from '@tanstack/react-router';
import { CalendarDays, Gift, Users } from 'lucide-react';
import type { ReactNode } from 'react';

import { LogoPlaceholder } from '@/components/layout/logo-placeholder';
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarTrigger,
  useSidebar,
} from '@/components/ui/sidebar';

const NAV_ITEMS = [
  { to: '/admin/eventos', label: 'Eventos', icon: CalendarDays },
  { to: '/admin/contactos', label: 'Contactos', icon: Users },
  { to: '/admin/rifas', label: 'Rifas', icon: Gift },
] as const;

function AdminNav() {
  const matchRoute = useMatchRoute();
  const { isMobile, setOpenMobile } = useSidebar();

  return (
    <SidebarMenu>
      {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
        <SidebarMenuItem key={to}>
          <SidebarMenuButton
            asChild
            size="lg"
            isActive={Boolean(matchRoute({ to, fuzzy: true }))}
            className="text-base"
          >
            <Link
              to={to}
              onClick={() => {
                // En móvil el menú es un Sheet: se cierra al navegar.
                if (isMobile) setOpenMobile(false);
              }}
            >
              <Icon />
              <span>{label}</span>
            </Link>
          </SidebarMenuButton>
        </SidebarMenuItem>
      ))}
    </SidebarMenu>
  );
}

/**
 * Layout de admin (/admin/..., salvo /admin/login): Sidebar de shadcn en escritorio
 * y Sheet en móvil (el propio Sidebar cambia a Sheet por debajo de 768px).
 */
export function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <SidebarProvider className="min-h-[calc(100svh-var(--env-banner-h))]">
      <Sidebar>
        <SidebarHeader className="border-b border-sidebar-border px-4 py-4">
          <LogoPlaceholder />
        </SidebarHeader>
        <SidebarContent>
          <SidebarGroup>
            <SidebarGroupLabel className="text-sidebar-foreground/70 tracking-widest uppercase">
              Administración
            </SidebarGroupLabel>
            <SidebarGroupContent>
              <AdminNav />
            </SidebarGroupContent>
          </SidebarGroup>
        </SidebarContent>
      </Sidebar>
      <SidebarInset>
        <header className="sticky top-(--env-banner-h) z-30 flex h-16 items-center gap-3 border-b-[5px] border-brand-accent bg-brand px-3 text-brand-foreground md:hidden">
          <SidebarTrigger
            aria-label="Abrir menú"
            className="size-11 text-brand-foreground hover:bg-brand-foreground/10 hover:text-brand-foreground"
          />
          <LogoPlaceholder />
        </header>
        <main className="w-full flex-1 px-4 py-6 md:px-8 md:py-8">{children}</main>
      </SidebarInset>
    </SidebarProvider>
  );
}
