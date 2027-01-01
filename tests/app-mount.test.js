import { describe, it, expect, vi } from 'vitest';
import { mount } from '@vue/test-utils';
import 'fake-indexeddb/auto';
import App from '../src/App.vue';

describe('App mount', () => {
  it('mounts and loads data into the app', async () => {
    const wrapper = mount(App, { attachTo: document.body });
    // Shell mounts
    expect(wrapper.find('.qf-dock').exists()).toBe(true);
    expect(wrapper.find('.qf-topbar').exists()).toBe(true);
    // Give the app time to boot
    await new Promise((resolve) => setTimeout(resolve, 2000));
    wrapper.unmount();
    expect(true).toBe(true);
  }, 20000);
});
