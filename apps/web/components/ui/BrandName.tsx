type Props = {
  className?: string;
  children?: React.ReactNode;
};

export function BrandName({ className = "", children = "Workistoindia" }: Props) {
  const colorClassName = className ? className : "text-brand-700";
  return <span className={colorClassName}>{children}</span>;
}
