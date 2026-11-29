import AutoPublish from "./auto-publish";

export default function AppLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <>
      <AutoPublish />
      {children}
    </>
  );
}
