/**
 * WordPress Dependencies
 */
import { Button, Modal } from '@wordpress/components';
import { createRoot, useEffect, useRef, useState } from '@wordpress/element';
import { __ } from '@wordpress/i18n';

/**
 * Internal Dependencies
 */
import { saveProgress } from './progress';
import { getSetupFields, SetupStep } from './welcome-setup';
import './welcome.scss';

const ROOT_ID = 'prc-wp-admin-tours-welcome';

let welcomeRoot = null;

function getWelcomeActions() {
	const actions = window.prcWpAdminTours?.welcome?.actions;
	return Array.isArray(actions) ? actions.filter((item) => item?.url) : [];
}

export function hasWelcomeContent() {
	return getWelcomeActions().length > 0 || getSetupFields().length > 0;
}

function getFocusable(root) {
	if (!root) {
		return [];
	}
	return Array.from(
		root.querySelectorAll(
			'a[href], button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])'
		)
	).filter((node) => !node.hasAttribute('disabled'));
}

function SplashLogo() {
	const logoUrl = window.prcWpAdminTours?.welcome?.logoUrl || '';
	if (!logoUrl) {
		return null;
	}

	return (
		<img
			className="prc-wp-admin-tours-welcome__logo"
			src={logoUrl}
			alt={__('Pew Research Center', 'prc-wp-admin-tours')}
			width="187"
			height="28"
		/>
	);
}

function WelcomeSplash({ tour, onDismissed }) {
	const bodyRef = useRef(null);
	const actions = getWelcomeActions();
	const exitIntentRef = useRef(null);
	const [setupFields] = useState(() => getSetupFields());
	const [step, setStep] = useState(() =>
		setupFields.length > 0 ? 'setup' : 'actions'
	);
	const [closing, setClosing] = useState(false);
	const setupIncompleteRef = useRef(setupFields.length > 0);
	const firstStepRef = useRef(true);

	useEffect(() => {
		if (firstStepRef.current) {
			firstStepRef.current = false;
			return;
		}
		getFocusable(bodyRef.current)[0]?.focus();
	}, [step]);

	// Without a handler on the overlay, a click on the backdrop drops focus to
	// <body>, where Modal no longer hears Escape or traps Tab.
	useEffect(() => {
		const overlay = bodyRef.current?.closest(
			'.components-modal__screen-overlay'
		);
		const keepFocus = (event) => {
			if (event.target === overlay) {
				event.preventDefault();
			}
		};
		overlay?.addEventListener('pointerdown', keepFocus);
		return () => overlay?.removeEventListener('pointerdown', keepFocus);
	}, []);

	const leave = (afterLeave) => {
		unmountWelcome();
		afterLeave?.();
	};

	const handleSkip = async () => {
		if (exitIntentRef.current === 'skip') {
			return;
		}
		exitIntentRef.current = 'skip';
		// Modal ends its exit animation before it calls onRequestClose, so it
		// would fade back in during the save. Keep it mounted but hidden: the
		// splash must stay in the DOM until the progress is stored.
		setClosing(true);
		try {
			await saveProgress({
				tourId: tour.id,
				status: 'dismissed',
				snooze: setupIncompleteRef.current,
			});
		} catch {
			// Still close so the user is not trapped.
		}
		leave(onDismissed);
	};

	const handleAction = async (url) => {
		if (exitIntentRef.current) {
			return;
		}
		exitIntentRef.current = 'action';
		try {
			await saveProgress({
				tourId: tour.id,
				status: 'completed',
				snooze: setupIncompleteRef.current,
			});
		} catch {
			// Navigate anyway.
		}
		if (exitIntentRef.current !== 'action') {
			try {
				await saveProgress({
					tourId: tour.id,
					status: 'dismissed',
					snooze: setupIncompleteRef.current,
				});
			} catch {
				// Skip already persisted dismissed.
			}
			return;
		}
		window.location.assign(url);
	};

	// Modal calls onRequestClose without an event when another Modal opens.
	// That is not a choice by the user, so close without saving progress.
	const handleRequestClose = (event) => {
		if (event) {
			void handleSkip();
			return;
		}
		if (!exitIntentRef.current) {
			leave();
		}
	};

	return (
		<Modal
			className="prc-wp-admin-tours-welcome"
			contentLabel={__('PRC Platform Onboarding', 'prc-wp-admin-tours')}
			icon={<SplashLogo />}
			size="medium"
			overlayClassName={closing ? 'is-closing' : undefined}
			onRequestClose={handleRequestClose}
			shouldCloseOnClickOutside={false}
			focusOnMount="firstContentElement"
		>
			<div ref={bodyRef} className="prc-wp-admin-tours-welcome__body">
				<p className="prc-wp-admin-tours-welcome__tagline">
					{__('PRC Platform Onboarding', 'prc-wp-admin-tours')}
				</p>
				{'setup' === step ? (
					<SetupStep
						fields={setupFields}
						onDone={(remaining) => {
							setupIncompleteRef.current = remaining.length > 0;
							if (actions.length === 0) {
								void handleSkip();
								return;
							}
							setStep('actions');
						}}
					/>
				) : null}
				{'actions' === step && actions.length > 0 ? (
					<>
						<p className="prc-wp-admin-tours-welcome__prompt">
							{__(
								'Where do you want to start?',
								'prc-wp-admin-tours'
							)}
						</p>
						<div className="prc-wp-admin-tours-welcome__actions">
							{actions.map((action, index) => (
								<Button
									key={action.id || action.url}
									className="prc-wp-admin-tours-welcome__action"
									variant={
										index === 0 ? 'primary' : 'secondary'
									}
									__next40pxDefaultSize
									onClick={() => handleAction(action.url)}
								>
									{action.label}
								</Button>
							))}
						</div>
					</>
				) : null}
				<div className="prc-wp-admin-tours-welcome__footer">
					<Button
						variant="tertiary"
						__next40pxDefaultSize
						onClick={handleSkip}
					>
						{__('Skip for now', 'prc-wp-admin-tours')}
					</Button>
				</div>
			</div>
		</Modal>
	);
}

export function unmountWelcome() {
	if (welcomeRoot) {
		welcomeRoot.unmount();
		welcomeRoot = null;
	}
	document.getElementById(ROOT_ID)?.remove();
}

export function mountWelcome(tour, { onDismissed } = {}) {
	if (!tour?.id) {
		return;
	}

	unmountWelcome();

	let node = document.getElementById(ROOT_ID);
	if (!node) {
		node = document.createElement('div');
		node.id = ROOT_ID;
		document.body.appendChild(node);
	}

	welcomeRoot = createRoot(node);
	welcomeRoot.render(<WelcomeSplash tour={tour} onDismissed={onDismissed} />);
}
