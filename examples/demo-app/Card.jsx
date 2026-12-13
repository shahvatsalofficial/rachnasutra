// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah

function openPanel() {
  return null;
}

export function Card() {
  return (
    <section>
      <button type="button"></button>
      <input type="text" name="city" />
      <p tabindex="3">Pinned note</p>
      <div onClick={openPanel}>Show details</div>
    </section>
  );
}
