import '@fontsource-variable/saira/wdth.css';
import './globals.css';

export const metadata = {
  title: { default: 'Model Library', template: '%s | Model Library' },
  description: 'Interactive 3D models you can take apart to learn how things work.',
};

export const viewport = { themeColor: '#0a0806', viewportFit: 'cover' };

export default function Layout({ children }) {
  return <html lang="en"><body>{children}</body></html>;
}
