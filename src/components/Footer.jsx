const Footer = () => {
  return (
    <footer className="border-t bg-muted/40 py-10">
      <div className="mx-auto flex max-w-5xl flex-col items-center gap-4 px-4 text-center">
        <p className="text-sm text-muted-foreground">基于 React + Vite + CloudBase 构建</p>
        <a
          href="https://github.com/TencentCloudBase/CloudBase-AI-ToolKit"
          target="_blank"
          rel="noopener noreferrer"
        >
          <img
            src="https://7463-tcb-advanced-a656fc-1257967285.tcb.qcloud.la/mcp/powered-by-cloudbase-badge.svg"
            alt="Powered by CloudBase"
            className="h-8"
          />
        </a>
        <p className="text-xs text-muted-foreground">
          Copyright © {new Date().getFullYear()} - All rights reserved
        </p>
      </div>
    </footer>
  );
};

export default Footer;
