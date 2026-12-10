export function Contours() {
  return (
    <div className="contours" aria-hidden="true">
      {Array.from({ length: 16 }, (_, i) => (
        <i key={i} style={{ width: 130 + i * 24, height: 74 + i * 17 }} />
      ))}
    </div>
  );
}
