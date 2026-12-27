declare module "*.png" { const url: string; export default url; }
declare module "*.html" { const page: Bun.HTMLBundle; export default page; }
