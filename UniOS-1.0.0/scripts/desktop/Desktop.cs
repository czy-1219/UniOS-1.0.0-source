using System;
using System.Diagnostics;
using System.IO;
using System.Net;
using System.Net.Sockets;
using System.Threading.Tasks;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

[assembly: System.Reflection.AssemblyFileVersion("1.0.4.0")]
[assembly: System.Reflection.AssemblyInformationalVersion("1.0.4")]
internal sealed class Desktop : Form {
    readonly WebView2 view = new WebView2();
    readonly Label loading = new Label();
    readonly string root = AppDomain.CurrentDomain.BaseDirectory;
    readonly string workspace;
    Process server;
    bool closing;
    Uri home;

    Desktop(string workspacePath) {
        workspace = workspacePath;
        Text = "UniOS";
        Icon = System.Drawing.Icon.ExtractAssociatedIcon(Application.ExecutablePath);
        Width = 1250; Height = 840;
        StartPosition = FormStartPosition.CenterScreen;
        loading.Text = "正在打开工作台…";
        loading.TextAlign = System.Drawing.ContentAlignment.MiddleCenter;
        loading.Dock = view.Dock = DockStyle.Fill;
        Controls.Add(view); Controls.Add(loading);
        Shown += async delegate { await StartApp(); };
        FormClosed += delegate {
            closing = true;
            if (server != null) {
                try { if (!server.HasExited) server.Kill(); } catch (InvalidOperationException) {}
                server.Dispose();
            }
        };
    }

    async Task StartApp() {
        try {
            var profile = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"UniOS-Desktop","WebView");
            var env = await CoreWebView2Environment.CreateAsync(null,profile);
            if (closing) return;
            await view.EnsureCoreWebView2Async(env);
            if (closing) return;
            var probe = new TcpListener(IPAddress.Loopback, 3107);
            try { probe.Start(); } catch (SocketException) { probe = new TcpListener(IPAddress.Loopback,0); probe.Start(); }
            var port = ((IPEndPoint)probe.LocalEndpoint).Port;
            probe.Stop();
            home = new Uri("http://127.0.0.1:"+port+"/");
            var start = new ProcessStartInfo(Path.Combine(root,"runtime","node.exe"), "desktop-server.mjs");
            start.WorkingDirectory = root; start.CreateNoWindow = true; start.UseShellExecute = false;
            start.EnvironmentVariables["UNIOS_DESKTOP_PORT"] = port.ToString();
            start.EnvironmentVariables["UNIOS_DESKTOP_WORKSPACE"] = workspace;
            server = Process.Start(start);
            view.CoreWebView2.NavigationStarting += (sender,e) => {
                var uri = new Uri(e.Uri);
                if (uri.GetLeftPart(UriPartial.Authority) != home.GetLeftPart(UriPartial.Authority)) {
                    e.Cancel = true; OpenLink(uri);
                }
            };
            view.CoreWebView2.NewWindowRequested += (sender,e) => {
                e.Handled = true;
                Uri uri;
                if (Uri.TryCreate(e.Uri,UriKind.Absolute,out uri)) OpenLink(uri);
            };
            for (int i=0; i<100 && !closing; i++) {
                if (server.HasExited) throw new Exception("本地服务提前退出，请检查工作区配置。");
                try {
                    using (var client = new WebClient()) {
                        client.Proxy = null;
                        await client.DownloadStringTaskAsync(home);
                    }
                    if (closing) return;
                    if (server.HasExited) throw new Exception("无法启动本地服务。");
                    view.Source = home; loading.Hide(); return;
                } catch (WebException) {}
                await Task.Delay(300);
            }
            if (!closing) throw new Exception("打开工作台超时，请重新启动。");
        } catch (Exception e) {
            if (!closing) { MessageBox.Show(this,e.Message,"UniOS 启动失败"); Close(); }
        }
    }

    static void OpenLink(Uri uri) {
        if (uri.Scheme == "https" || uri.Scheme == "http")
            Process.Start(new ProcessStartInfo(uri.AbsoluteUri){UseShellExecute=true});
    }

    [STAThread] static void Main(string[] args) {
        Application.EnableVisualStyles();
        Application.SetCompatibleTextRenderingDefault(false);
        Application.Run(new Desktop(args.Length==2 && args[0]=="--workspace" ? Path.GetFullPath(args[1]) : AppDomain.CurrentDomain.BaseDirectory));
    }
}
