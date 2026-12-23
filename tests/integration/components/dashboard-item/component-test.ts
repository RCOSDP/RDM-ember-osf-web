import { render } from '@ember/test-helpers';
import { hbs } from 'ember-cli-htmlbars';
import setupMirage from 'ember-cli-mirage/test-support/setup-mirage';
import { t } from 'ember-intl/test-support';
import { setupRenderingTest } from 'ember-qunit';
import { TestContext } from 'ember-test-helpers';
import { module, test } from 'qunit';

module('Integration | Component | dashboard-item', hooks => {
    setupRenderingTest(hooks);
    setupMirage(hooks);

    hooks.beforeEach(function(this: TestContext) {
        this.store = this.owner.lookup('service:store');
    });

    test('it renders', async function(assert) {
        const node = server.create('node', {}, 'withContributors');
        const project = await this.store.findRecord('node', node.id, { include: 'bibliographic_contributors' });

        this.set('node', project);
        await render(hbs`<DashboardItem @node={{this.node}} />`);
        assert.dom('[data-test-dashboard-item-title]').exists();
        assert.dom('[data-test-dashboard-item-title]').containsText(project.title, 'Title is set properly');
        assert.dom(`a[href*="${project.links.html}"]`).exists('Link goes to the node\'s html link');
    });

    test('quota notice when quota values are missing', async function(assert) {
        const captured: string[] = [];
        // @ts-ignore
        window.Raven = { captureException: (e: Error) => captured.push(e.message) };

        try {
            for (const quota of [{}, { quotaRate: 0.95 }, { quotaThreshold: 0.9 }]) {
                captured.length = 0;
                const { id } = server.create('node', quota);
                this.set('node', await this.store.findRecord('node', id));
                await render(hbs`<DashboardItem @node={{this.node}} />`);
                await render(hbs`<DashboardItem @node={{this.node}} />`);

                assert.dom('.di-notice').hasText(t('dashboard.quota_unavailable').toString());
                assert.deepEqual(captured, [`Quota is missing for node ${id}`], 'The missing quota is reported once');
            }

            captured.length = 0;
            const unused = server.create('node', { quotaRate: 0, quotaThreshold: 0.9 });
            this.set('node', await this.store.findRecord('node', unused.id));
            await render(hbs`<DashboardItem @node={{this.node}} />`);

            assert.dom('.di-notice').hasText('', 'A quota rate of zero is not missing');
            assert.deepEqual(captured, [], 'Nothing is reported');
        } finally {
            // @ts-ignore
            delete window.Raven;
        }
    });
});
