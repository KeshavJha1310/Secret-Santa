import './globals.css';
export const metadata = { title: 'Secret Santa 🎅', description: 'Office Secret Santa' };
export default function RootLayout({ children }) {
  return (<html lang="en"><head>
    <link href="https://fonts.googleapis.com/css2?family=Bungee&family=Space+Grotesk:wght@500;700&display=swap" rel="stylesheet" />
  </head><body>
    <i className="blob b1" /><i className="blob b2" /><i className="zig" />
    <main>{children}</main></body></html>);
}
