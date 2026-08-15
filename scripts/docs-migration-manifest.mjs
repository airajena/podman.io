export const DOCUMENTS = [
  {
    source: 'docs/tutorials/rootless_tutorial.md',
    route: '/docs/tutorials/rootless',
    sidebarPosition: 1,
    assets: [],
    rationale: 'Authored tutorial, no duplicates in podman.io, exposes link patterns (podman.io URLs, generated sources, sibling repos)',
  },
  {
    source: 'docs/tutorials/basic_networking.md',
    route: '/docs/tutorials/basic-networking',
    sidebarPosition: 2,
    assets: [
      'podman_bridge.png',
      'podman_macvlan.png',
      'podman_rootless_default.png',
      'podman_pod.png',
    ],
    rationale: 'Authored tutorial with co-located assets; currently linked raw in sidebars.js Network entry; highest-value migration target',
  },
  {
    source: 'docs/tutorials/socket_activation.md',
    route: '/docs/tutorials/socket-activation',
    sidebarPosition: 3,
    assets: [],
    rationale: 'Authored tutorial; control case with existing internal docs.podman.io links; no assets',
  },
  {
    source: 'docs/tutorials/podman-install-certificate-authority.md',
    route: '/docs/tutorials/install-certificate-authority',
    sidebarPosition: 4,
    assets: [],
    rationale: 'Authored tutorial; exposes latent defects in migration (heading skip, escaped image path)',
  },
];

export const REJECTED = [
  {
    source: 'docs/tutorials/podman_tutorial.md',
    reason: 'ALREADY DUPLICATED — podman.io docs/index.md copied it, both have diverged independently. Reconcile first.',
  },
  {
    source: 'docs/tutorials/podman-for-windows.md',
    reason: 'OVERLAPS — podman.io docs/installation.md already covers this (732 lines). Deduplicating scope out of this pass.',
  },
  {
    source: 'docs/tutorials/podman_tutorial_cn.md',
    reason: 'OUT OF SCOPE — i18n not active (docusaurus.config.js: locales: [\'en\'])',
  },
  {
    source: 'docs/source/**',
    reason: 'GENERATED — built by make docs/remote-docs.sh/pandoc, versioned with binary. Documented in docs/README.md as release-process constraint. Never migrate.',
  },
];
