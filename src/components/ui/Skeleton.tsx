export function TextSkeleton({
  width = 'w-24',
  height = 'h-3.5',
}: {
  width?: string;
  height?: string;
}) {
  return (
    <span
      className={`inline-block ${height} ${width} rounded-md bg-black/[0.08] animate-pulse align-middle`}
    />
  );
}