# promptshare

Prompt Share, at [promptshare.cc](https://promptshare.cc): save LLM prompts and skills once and use
them from any assistant, and continue a conversation's state in another session, another assistant,
or with people you invite. Signed in with a 2earl account
([login.2earl.com](https://github.com/2earl/login)); assistants reach it through the
[2earl MCP gateway](https://github.com/2earl/mcp).

**Status:** live. The website is at [promptshare.cc](https://promptshare.cc) and the MCP server at
`https://mcp.2earl.com/promptshare`; a merge to `main` that changes the service deploys after the
owner approves the run. To connect an assistant, see
[promptshare.cc/connect](https://promptshare.cc/connect). What each phase delivered:
[Design §10](docs/DESIGN.md#10-phases).

## Documents

- [Design](docs/DESIGN.md): prompts, shared sessions, MCP tools, data, moderation, phases
- [Threat model](docs/THREAT_MODEL.md)
- [Legal requirements](docs/LEGAL.md): what hosting users' content requires, and where it is met
- [Directories](docs/DIRECTORIES.md): where Prompt Share is listed, and how each listing is updated

## Development

```sh
pnpm install
pnpm test        # Workers runtime (vitest + @cloudflare/vitest-plugin)
pnpm typecheck
pnpm lint
pnpm build       # dry-run bundle
```

## Security

Please report vulnerabilities privately. See [SECURITY.md](SECURITY.md).

## License

Proprietary. All rights reserved; see [LICENSE](LICENSE).
