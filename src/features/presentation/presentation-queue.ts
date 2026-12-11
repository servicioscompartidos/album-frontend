import type { Foto } from '@/types/photos/photos.type';

/**
 * La cola de la presentación (lógica pura, sin React): las fotos visibles de la más vieja a la
 * más nueva, cuál se está mostrando y cuáles entraron en vivo y esperan su turno.
 * - Una foto que entra en vivo (`upsert`) pasa a ser la **siguiente** en mostrarse; si entran varias,
 *   en el orden en que llegaron. Después la cola sigue por su lugar en el orden.
 * - Una foto que sale (`remove`) deja la cola al instante; si se estaba mostrando, pasa a la siguiente.
 * - Al terminar la última, vuelve a empezar (bucle).
 */

export interface QueueState {
  /** Más vieja primero (`createdAt` y, si empatan, `id`). */
  order: Foto[];
  /** La foto que se muestra (`null` si no hay fotos). */
  currentId: string | null;
  /** Ids de las fotos que entraron en vivo y se muestran a continuación, en orden de llegada. */
  jump: string[];
}

export type QueueAction =
  /** Carga inicial, o recarga tras un `reset`: conserva la foto actual si sigue existiendo. */
  | { type: 'load'; fotos: Foto[] }
  /** `foto-nueva` y `foto-visible`: entra en su lugar del orden y pasa a ser la siguiente. */
  | { type: 'upsert'; foto: Foto }
  /** `foto-actualizada`: cambia los datos de una foto que ya está en la cola. */
  | { type: 'update'; foto: Foto }
  /** `foto-oculta`, `foto-eliminada` o una imagen que falló. */
  | { type: 'remove'; id: string }
  | { type: 'next' }
  | { type: 'prev' };

export const initialQueue: QueueState = { order: [], currentId: null, jump: [] };

export function compareAscending(
  a: Pick<Foto, 'createdAt' | 'id'>,
  b: Pick<Foto, 'createdAt' | 'id'>,
) {
  const byDate = Date.parse(a.createdAt) - Date.parse(b.createdAt);
  if (byDate !== 0) return byDate;
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
}

function sorted(fotos: Foto[]): Foto[] {
  return [...fotos].sort(compareAscending);
}

/** La foto que se muestra, o `null`. */
export function currentFoto(state: QueueState): Foto | null {
  return state.order.find((foto) => foto.id === state.currentId) ?? null;
}

/** Ids de lo que viene: primero las que entraron en vivo y después la que sigue en el orden. */
export function upcomingIds(state: QueueState): string[] {
  const ids = state.jump.filter((id) => state.order.some((foto) => foto.id === id));
  const count = state.order.length;
  if (count > 1) {
    const index = state.order.findIndex((foto) => foto.id === state.currentId);
    const following = state.order[(index + 1) % count];
    if (following && !ids.includes(following.id)) ids.push(following.id);
  }
  return ids;
}

export function queueReducer(state: QueueState, action: QueueAction): QueueState {
  switch (action.type) {
    case 'load': {
      const order = sorted(action.fotos);
      const keep = order.some((foto) => foto.id === state.currentId);
      return {
        order,
        currentId: keep ? state.currentId : (order[0]?.id ?? null),
        jump: state.jump.filter((id) => order.some((foto) => foto.id === id)),
      };
    }

    case 'upsert': {
      const exists = state.order.some((foto) => foto.id === action.foto.id);
      const order = sorted(
        exists
          ? state.order.map((foto) => (foto.id === action.foto.id ? action.foto : foto))
          : [...state.order, action.foto],
      );
      if (exists) return { ...state, order };
      // Con la pantalla vacía, la primera foto arranca sola.
      if (state.currentId === null) return { order, currentId: action.foto.id, jump: [] };
      return { ...state, order, jump: [...state.jump, action.foto.id] };
    }

    case 'update': {
      if (!state.order.some((foto) => foto.id === action.foto.id)) return state;
      return {
        ...state,
        order: sorted(state.order.map((foto) => (foto.id === action.foto.id ? action.foto : foto))),
      };
    }

    case 'remove': {
      const index = state.order.findIndex((foto) => foto.id === action.id);
      const jump = state.jump.filter((id) => id !== action.id);
      if (index === -1) return jump.length === state.jump.length ? state : { ...state, jump };
      const order = state.order.filter((foto) => foto.id !== action.id);
      if (state.currentId !== action.id) return { order, currentId: state.currentId, jump };
      if (order.length === 0) return { order, currentId: null, jump: [] };
      // Se estaba mostrando: pasa a la siguiente en ese momento.
      const [first, ...rest] = jump;
      if (first !== undefined) return { order, currentId: first, jump: rest };
      return { order, currentId: order[index % order.length]?.id ?? null, jump };
    }

    case 'next': {
      if (state.order.length === 0) return state;
      const valid = state.jump.filter((id) => state.order.some((foto) => foto.id === id));
      const [first, ...rest] = valid;
      if (first !== undefined) return { ...state, currentId: first, jump: rest };
      const index = state.order.findIndex((foto) => foto.id === state.currentId);
      return { ...state, currentId: state.order[(index + 1) % state.order.length]?.id ?? null };
    }

    case 'prev': {
      const count = state.order.length;
      if (count === 0) return state;
      const index = state.order.findIndex((foto) => foto.id === state.currentId);
      const previous = index === -1 ? count - 1 : (index - 1 + count) % count;
      return { ...state, currentId: state.order[previous]?.id ?? null };
    }
  }
}
