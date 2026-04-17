type Props = {
  eyebrow?: string;
  title: string;
  description?: string;
};

export function PageHeader({ eyebrow, title, description }: Props) {
  return (
    <section className="border-b border-border bg-gradient-to-b from-brand-soft/60 to-background">
      <div className="container mx-auto px-4 py-16 md:py-20">
        {eyebrow && (
          <p className="text-sm font-medium uppercase tracking-wider text-brand">
            {eyebrow}
          </p>
        )}
        <h1 className="mt-2 text-4xl font-bold tracking-tight text-foreground md:text-5xl">
          {title}
        </h1>
        {description && (
          <p className="mt-4 max-w-2xl text-lg text-muted-foreground">{description}</p>
        )}
      </div>
    </section>
  );
}
