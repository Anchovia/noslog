import { ArcadeMapHost } from "@/features/arcades/components/arcade-map-host";

export default function GamecenterLayout({
    children,
}: Readonly<{ children: React.ReactNode }>) {
    return <ArcadeMapHost>{children}</ArcadeMapHost>;
}
