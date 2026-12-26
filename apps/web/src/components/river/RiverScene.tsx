import { createSignal, For, onCleanup, onMount } from 'solid-js';
import { waters } from '../../data/waters';
import type { Tree } from '../../utils/garden';
import { animateBoat } from './Boat';
import './river.css';

const banks = [
  [38, 27],
  [70, 38],
  [39, 52],
];
const order = [0, 5, 4, 1, 3, 2];

export default function RiverScene(props: { trees: readonly Tree[]; night: boolean }) {
  let boat!: HTMLCanvasElement;
  onMount(() => animateBoat(boat, () => props.night));
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const [still, setStill] = createSignal(motion.matches);
  const update = () => setStill(motion.matches);
  motion.addEventListener('change', update);
  onCleanup(() => motion.removeEventListener('change', update));

  function position(i: number, turn: number) {
    const pending = order.filter((index) => props.trees[index].stage === null);
    const route = pending.filter((_, j) => j % banks.length === i);
    const pair = pending.length === 1 && i === 1;
    const destination = pair ? pending[0] : route.length ? route[turn % route.length] : undefined;
    let [x, y] = banks[i];
    if (destination !== undefined) {
      const spot = waters[destination].view;
      x = spot.x + (spot.x < 50 ? 1 : -1) * (pair ? -6 : 5);
      y = spot.y - (pair ? 4.2 : 2.4);
    }
    return { left: x + '%', top: y + '%', '--wing': [13.5, 13, 15][i] + (y - 38) * 0.04 + 'px' };
  }

  return (
    <>
      <div id="agua-viva" aria-hidden="true">
        <svg viewBox="0 0 937 1679" preserveAspectRatio="none" fill="none" stroke-linecap="round">
          <g class="cascada">
            <path d="M143 142Q163 150 163 203L163 349" />
            <path d="M152 146Q172 162 169 213L171 337" />
            <path d="M156 144Q179 161 176 227L179 318" />
          </g>
          <g class="corriente">
            <path d="M194 521C49 567 347 563 160 610S498 640 284 723C217 758 312 771 358 778" />
            <path d="M862 648C794 671 844 675 723 691S840 725 669 763Q623 776 605 796" />
            <path d="M349 779C434 786 549 812 453 855S293 892 416 926S485 992 374 1026S179 1091 80 1147" />
            <path d="M679 760C621 783 555 828 473 857S325 889 435 926S496 998 380 1031S198 1094 59 1174" />
            <path d="M471 843C425 863 360 863 325 904M386 920C516 966 455 986 322 1028M262 1055Q145 1094 18 1151" />
            <path d="M473 907C519 931 643 977 441 1040S243 1092 128 1173" />
            <path d="M907 751C791 775 690 784 769 817Q768 830 705 839C618 856 756 899 565 889" />
            <path d="M5 884 C58 906 137 895 70 920S251 924 129 967Q69 998 187 1010" />
          </g>
        </svg>
        <canvas id="barca" ref={boat} width="216" height="196" />
      </div>
      <svg width="0" height="0" aria-hidden="true" class="absolute">
        <defs>
          <g id="ala">
            <path fill="#173c39" d="M0 2C-3-7-13-13-18-13C-19-6-16 0-5 2Z" />
            <path fill="#305853" d="M-1 0C-8-1-15 3-13 8C-12 11-9 10-8 12C-4 12-1 6-1 0Z" />
            <path fill="#f3e7c7" opacity=".72" d="M-16-10Q-9-8-4-2Q-13-6-16-10M-10 8Q-9 4-4 3Z" />
          </g>
          <g id="alas">
            <use href="#ala" />
            <use href="#ala" transform="scale(-1 1)" />
          </g>
          <path
            id="cuerpo"
            fill="#163530"
            d="M0 9Q-3-3 0-4Q3-3 0 9M0-2Q-1-8-5-9Q-2-9 0-5Q2-9 5-9Q1-8 0-2"
          />
        </defs>
      </svg>

      <div id="luciernagas" aria-hidden="true">
        <For each={banks}>
          {(_, index) => {
            const [turn, setTurn] = createSignal(0);
            return (
              <i
                style={position(index(), still() ? 0 : turn())}
                onAnimationIteration={(event) => {
                  if (event.animationName === 'destello') setTurn((n) => n + 1);
                }}
              >
                <svg viewBox="-20 -15 40 30">
                  <use href="#alas" />
                  <use href="#cuerpo" />
                </svg>
              </i>
            );
          }}
        </For>
      </div>
    </>
  );
}
