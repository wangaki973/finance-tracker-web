var config = {
    darkMode: ["class"],
    content: ["./index.html", "./src/**/*.{ts,tsx}"],
    theme: {
        extend: {
            colors: {
                background: "hsl(var(--background))",
                foreground: "hsl(var(--foreground))",
                card: "hsl(var(--card))",
                "card-foreground": "hsl(var(--card-foreground))",
                primary: "hsl(var(--primary))",
                "primary-foreground": "hsl(var(--primary-foreground))",
                muted: "hsl(var(--muted))",
                "muted-foreground": "hsl(var(--muted-foreground))",
                border: "hsl(var(--border))",
            },
            borderRadius: {
                lg: "1.25rem",
                md: "1rem",
                sm: "0.75rem",
            },
            boxShadow: {
                glow: "0 24px 80px rgba(0, 0, 0, 0.45)",
            },
        },
    },
    plugins: [],
};
export default config;
