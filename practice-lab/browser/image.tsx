export default function Image({ src, priority, width, loading, style, ...props }: any) {
  const path = typeof src === 'string' ? src : src.src;
  let source = (window as any).__practiceAssets[path] ?? path;
  let srcSet: string | undefined;
  if (path === '/tsaat-logo.png') {
    const logos = (window as any).__practiceLogoSources;
    // The reference app requests 1x and 2x at the next supported Next.js image size.
    const sizes = Object.keys(logos).map(Number).sort((a, b) => a - b);
    const candidate = (target: number) => logos[sizes.find(size => size >= target) ?? sizes[sizes.length - 1]];
    source = candidate(Number(width) * 2);
    srcSet = `${candidate(Number(width))} 1x, ${source} 2x`;
  }
  const priorityProps = priority ? { fetchpriority: 'high' } : {};
  return <img {...props} {...priorityProps} width={width} loading={loading ?? (priority ? undefined : 'lazy')}
    decoding="async" data-nimg="1" style={{ color: 'transparent', ...style }} srcSet={srcSet} src={source} />;
}
