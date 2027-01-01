<template>
  <section class="qf-workspace" aria-label="Bind workspace">
    <header class="qf-workspace-head">
      <div>
        <h1 class="qf-workspace-title">Bind</h1>
        <p class="qf-workspace-sub" v-if="project">Cover, creep and imposition for {{ project.title }}</p>
        <p class="qf-workspace-sub" v-else>No project selected</p>
      </div>
    </header>

    <div v-if="!project" class="qf-empty">Select a project to plan covers and creep.</div>

    <template v-else>
      <div class="qf-kpi-grid">
        <div class="qf-kpi"><div class="qf-kpi-value">{{ cover ? cover.spineMm100 / 100 : 0 }}</div><div class="qf-kpi-label">Spine (mm)</div></div>
        <div class="qf-kpi"><div class="qf-kpi-value">{{ cover ? cover.boardW / 4572 : 0 }}</div><div class="qf-kpi-label">Board (mm)</div></div>
        <div class="qf-kpi"><div class="qf-kpi-value">{{ cover ? cover.wrapW / 4572 : 0 }}</div><div class="qf-kpi-label">Wrap (mm)</div></div>
        <div class="qf-kpi"><div class="qf-kpi-value">{{ creep ? creep.code : '-' }}</div><div class="qf-kpi-label">Creep guard</div></div>
      </div>

      <div class="qf-two-pane">
        <div class="qf-side-panel">
          <div class="qf-card">
            <h2 class="qf-card-title">Cover</h2>
            <div class="qf-kv" v-if="cover">
              <span class="qf-field-label">Spine (ticks)</span><strong>{{ cover.spineTicks }}</strong>
              <span class="qf-field-label">Board W x H</span><strong>{{ cover.boardW }} x {{ cover.boardH }}</strong>
              <span class="qf-field-label">Case W x H</span><strong>{{ cover.caseW }} x {{ cover.caseH }}</strong>
              <span class="qf-field-label">Wrap W x H</span><strong>{{ cover.wrapW }} x {{ cover.wrapH }}</strong>
            </div>
            <div v-else class="qf-empty">Cover not computable for this configuration.</div>
          </div>
          <div class="qf-card">
            <h2 class="qf-card-title">Creep</h2>
            <div v-if="creep" class="qf-kv">
              <span class="qf-field-label">Max creep</span><strong>{{ creep.maxCreepUm }} um</strong>
              <span class="qf-field-label">Trim allowed</span><strong>{{ project.foreEdgeTrimUm }} um</strong>
              <span class="qf-field-label">Fits</span><strong>{{ creep.fits ? 'YES' : 'NO' }}</strong>
            </div>
          </div>
        </div>

        <div class="qf-preview-pane">
          <div class="qf-card">
            <h2 class="qf-card-title">Share summary as QR</h2>
            <p class="qf-caption">Deterministic QR of the project summary (byte mode, version 6 max).</p>
            <div class="qf-qr" aria-label="QR code of the project summary" v-if="qrSvg" v-html="qrSvg"></div>
            <div v-else class="qf-empty">Summary too large for a QR code.</div>
            <div class="qf-row qf-row-end qf-bind-actions">
              <button class="qf-btn" type="button" @click="downloadQr">Download summary (.svg)</button>
            </div>
          </div>
        </div>
      </div>
    </template>
  </section>
</template>

<script>
import { computed, inject } from 'vue';
import { coverLayout, creepGuard } from '../engine/index.js';
import { qrToSvg, qrSvgBytes } from '../qr/qr-svg.js';
import { setProp } from '../styles/inline.js';

export default {
  name: 'BindWorkspace',
  setup() {
    const appdata = inject('appdata');
    const project = computed(() => appdata.currentProject);

    const cover = computed(() => {
      const p = project.value;
      if (!p) return null;
      try {
        return coverLayout({
          trimW: p.trimW, trimH: p.trimH,
          pages: p.pages % 2 === 0 ? p.pages : p.pages + 1,
          caliperUm: p.caliperUm,
          hingeTicks: p.hingeTicks, squareTicks: p.squareTicks, turnInTicks: p.turnInTicks
        });
      } catch (e) {
        return null;
      }
    });

    const creep = computed(() => {
      const p = project.value;
      if (!p) return null;
      try {
        return creepGuard(p.pages, p.caliperUm, p.foreEdgeTrimUm);
      } catch (e) {
        return null;
      }
    });

    const qrText = computed(() => {
      const p = project.value;
      if (!p) return null;
      return 'QUIRE-FORGE:' + p.title + ':' + p.pages + 'pp:' + p.caliperUm + 'um';
    });
    const qrSvg = computed(() => {
      const t = qrText.value;
      if (!t) return null;
      try {
        return qrToSvg(t).svg;
      } catch (e) {
        return null;
      }
    });
    const qrBytes = computed(() => {
      const t = qrText.value;
      if (!t) return null;
      try {
        return qrSvgBytes(t);
      } catch (e) {
        return null;
      }
    });

    function downloadQr() {
      if (!qrBytes.value) return;
      const blob = new Blob([qrBytes.value], { type: 'image/svg+xml' });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = 'quire-forge-summary.svg';
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    }

    return { project, cover, creep, qrSvg, downloadQr };
  }
};
</script>
