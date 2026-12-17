import { readFileSync, writeFileSync } from 'node:fs'
const notice = [
  [
    'Jukebox · After the Last Customer Leaves and December Window Seat, Gemini-generated music and artwork. These recordings and artwork are separate from the Apache-2.0 code license.',
    null,
    'https://github.com/jian-mo/robo-arcade/blob/main/ART.md',
  ],
  [
    'Panda arm meshes and modified robot model · MuJoCo Menagerie, Google DeepMind and Franka contributors',
    'public/licenses/panda.txt',
    'https://github.com/google-deepmind/mujoco_menagerie/tree/c78175e250ba36b0c131b8886bdce64eb77bb22a/franka_emika_panda',
  ],
  [
    'MuJoCo WebAssembly · Google DeepMind · Apache 2.0 (same terms as above). The JavaScript loader has been adapted to use static Embind closures in place of dynamic code generation. The WASM binary is unchanged.',
    null,
    'https://github.com/google-deepmind/mujoco',
  ],
  ['Three.js', 'node_modules/three/LICENSE', 'https://github.com/mrdoob/three.js'],
  ['Lucide icons', 'node_modules/lucide/LICENSE', 'https://lucide.dev/'],
  [
    'DM Sans',
    'node_modules/@fontsource-variable/dm-sans/LICENSE',
    'https://github.com/googlefonts/dm-fonts',
  ],
  [
    'Nunito',
    'node_modules/@fontsource-variable/nunito/LICENSE',
    'https://github.com/googlefonts/nunito',
  ],
  [
    'Mediabunny · unmodified modules bundled from npm · source available at the link below',
    'node_modules/mediabunny/LICENSE',
    'https://registry.npmjs.org/mediabunny/-/mediabunny-' +
      JSON.parse(readFileSync('node_modules/mediabunny/package.json', 'utf8')).version +
      '.tgz',
  ],
]
  .map(([title, file, url]) => [title, url, file ? readFileSync(file, 'utf8') : ''].join('\n'))
  .join('\n\n')
writeFileSync(
  'public/NOTICES.txt',
  'Robo Grab · third-party notices\nThe arm meshes were quantized and combined. Collision hulls, fingers, servo parameters, contact settings and gravity compensation were adapted for this simulator.\n\n' +
    notice,
)
