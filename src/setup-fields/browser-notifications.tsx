import { useCallback, useEffect, useState } from '@wordpress/element';
import { Button } from '@wordpress/components';
import { __ } from '@wordpress/i18n';
import { FieldError } from './field-error';

export default function BrowserNotificationSubscription() {
	const firebaseMessaging =
		'function' === typeof window?.fcm?.getBrowserSubscription &&
		'function' === typeof window?.fcm?.subscribeToBrowserNotifications &&
		'function' === typeof window?.fcm?.validateInstallation &&
		'number' === typeof window?.fcm?.userId;
	const [isBlocked, setBlocked] = useState(false);
	const [isSubscribed, setSubscribed] = useState<boolean | null>(null);
	const [isSubscribing, setSubscribing] = useState(false);
	const [browserError, setBrowserError] = useState<string | null>(null);

	const getBrowserSubscription = useCallback(async () => {
		if (!firebaseMessaging) {
			throw new Error('Firebase unavailable.');
		}
		if (!('Notification' in window)) {
			throw new Error('Notifications unsupported.');
		}
		const browserSubscribed = await window.fcm
			.getBrowserSubscription()
			.catch((error: Error) => {
				setBrowserError(error.message);
				return false;
			});
		const validInstallation = await window.fcm
			.validateInstallation()
			.catch((error: Error) => {
				setBrowserError(error.message);
				return false;
			});
		return {
			blocked: 'denied' === Notification.permission,
			subscribed: browserSubscribed && validInstallation,
		};
	}, [firebaseMessaging]);

	useEffect(() => {
		getBrowserSubscription()
			.then((status) => {
				const blockedNotif = status.blocked
					? 'Notifications are blocked.'
					: null;
				setBrowserError(blockedNotif);
				setBlocked(status.blocked);
				setSubscribed(status.subscribed);
			})
			.catch((error) => {
				setBrowserError(error.message);
				setBlocked(true);
				setSubscribed(false);
			});
	}, [getBrowserSubscription, isSubscribing]);

	const subscribeToNotifications = useCallback(async () => {
		setSubscribing(true);
		if (window.fcm.userId <= 0 || !firebaseMessaging) {
			setSubscribing(false);
			setSubscribed(null);
			return false;
		}
		const results = await window.fcm
			.subscribeToBrowserNotifications(window.fcm.userId)
			.catch((error: Error) => {
				setBrowserError(error.message);
			});
		setSubscribing(false);
		setSubscribed(null);
		return results;
	}, [firebaseMessaging, setSubscribing]);

	const helpText = isSubscribed ? (
		<>
			This browser is subscribed to browser notifications.{' '}
			<a href="profile.php#browser-notifications">
				Visit your profile page to manage all your browser
				subscriptions.
			</a>
		</>
	) : (
		'This browser is not subscribed to browser notifications.'
	);

	return (
		<div className="prc-wp-admin-tours-welcome__field">
			<p className="prc-wp-admin-tours-welcome__field-label">
				Browser Notifications
			</p>
			{null === isSubscribed || isSubscribing ? (
				<p className="prc-wp-admin-tours-welcome__field-help">
					<span
						className="spinner is-active"
						style={{ float: 'none', margin: '0 10px' }}
					></span>{' '}
					Loading...
				</p>
			) : (
				<>
					<p className="prc-wp-admin-tours-welcome__field-help">
						{helpText}
					</p>
					{!isSubscribed && (
						<Button
							className="prc-wp-admin-tours-welcome__action"
							variant="secondary"
							__next40pxDefaultSize
							onClick={() => subscribeToNotifications()}
							disabled={isBlocked}
						>
							{__(
								'Subscribe to browser notifications?',
								'prc-wp-admin-tours'
							)}
						</Button>
					)}
				</>
			)}
			<FieldError error={browserError} />
		</div>
	);
}
