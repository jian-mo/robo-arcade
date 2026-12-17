# Security and privacy

Please [report a vulnerability privately](https://github.com/jian-mo/robo-arcade/security/advisories/new). Give the affected commit or URL, the expected behavior and a minimal reproduction in a local clone. Avoid live testing against other players' scores, heavy traffic or real account data. Never include a credential or a browser's owner key in a public issue.

A replay is untrusted input. Use the bounded parser and an isolated simulation. The public game accepts a fixed command language. Keep out executable user scripts, remote asset URLs and direct scene state writes. The application needs no microphone, camera or display capture permission.

The production service uses private object storage. The nickname, category, verified score, simulated performance and command trace of a posted run are public. The server stores a digest of the browser's removal key. Clearing browser data or switching hosts can remove the ability to withdraw a score from this device. A player who shared a recording cannot recall copies made by others.

Keep object-storage credentials in the production server environment only. Never prefix them with `VITE_`. Development and tests use memory storage. Preview deployments disable the board. Pull requests should run without deployment credentials and with read-only repository permissions.

The request limiter is local to one function instance. It cannot cap total traffic or hosting costs across instances. Apply hosting-level usage controls where needed. Identity, real time and camera-only input are outside the trust boundary.
