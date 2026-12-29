export const cliCommands = {
  shell:
    'script=$(curl -qfsS https://pninefive.xyz/cli/install.sh) && sh -c "$script"',
  powershell:
    "Invoke-RestMethod -Uri 'https://pninefive.xyz/cli/install.ps1' -MaximumRedirection 0 -ErrorAction Stop | Invoke-Expression",
  manual:
    'gh repo clone shady-labs/downbad-infra pninefive-cli\ncd pninefive-cli\ngo install ./cmd/downbad',
  verify: 'downbad version\ndownbad login\ndownbad status --json',
};
