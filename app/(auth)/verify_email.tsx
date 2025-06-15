import {ActivityIndicator, Image, Text, View} from "react-native";
import {useSession} from "@/context/auth_context";
import {useEffect, useState} from "react";
import {BloomIcon} from "@/assets/icons/BloomIcon";
import BackButton from "@/components/BackButton";
import Button from "@/components/Button";
import {router} from "expo-router";


export default function Verify_email() {
    const {user} = useSession()
    const [isVerified, setIsVerified] = useState(false);
    const userEmail = user?.email;
    useEffect(() => {
        if (!user) return;

        let interval: NodeJS.Timeout | null = null;

        const checkVerificationStatus = async () => {
            await user.reload();
            if (user.emailVerified) {
                setIsVerified(true);
                clearInterval(interval!); // Stop checking once verified

                setTimeout(() => {
                    router.replace('/(app)/(profile_setup)');
                }, 1500); // Short delay for UX
            }
        };
        // Check once immediately
        checkVerificationStatus();

        // Set interval only if not verified
        if (!user.emailVerified) {
            interval = setInterval(checkVerificationStatus, 3000);
        }

        return () => {
            if (interval) clearInterval(interval);
        };
    }, [user]);

    const [timeLeft, setTimeLeft] = useState(120);
    const [buttonType, setButtonType] = useState("secondary");

    useEffect(() => {
        if (timeLeft == 0) {
            setButtonType("primary");
            return;
        }

        const timer = setInterval(() => {
            setTimeLeft((prevTime) => (prevTime > 0 ? prevTime - 1 : 0));
        }, 1000);
        return () => clearInterval(timer);
    }, [timeLeft]);
    return (
        <View className={'w-full h-full bg-white pt-12 px-5 flex'}>
            <View className={'w-full flex-row justify-between items-center my-5'}>
                <BackButton/>
                <BloomIcon size={34}/>
            </View>
            <View className={'w-full items-center my-8'}>
                <Image source={require('../../assets/images/email-link.png')} resizeMode={'contain'}/>
            </View>
            <View className={'w-full mb-4 gap-7 items-center mt-14'}>
                <Text className={'font-interBold text-3xl font-bold '}>Check your
                    email</Text>
                <Text className={'font-interRegular tracking-wider'}>We've sent a link to{" "}
                    <Text
                        className={'text-secondary font-interMedium'}>
                        {user?.email}
                    </Text>.
                    Please check your inbox and click the link to verify your email.
                </Text>
            </View>
            <View className={'justify-center w-full my-8'}>
                <Button title={'Resend Link'} type={buttonType}/>
                <Text className="text-black mt-2 text-center">
                    {timeLeft > 0
                        ? `Expires in ${Math.floor(timeLeft / 60)}:${(timeLeft % 60)
                            .toString()
                            .padStart(2, "0")}`
                        : "Link has expired"}
                </Text>
            </View>
            <View className={' bottom-16 w-full absolute'}>
                <Text className={'font-interRegular text-gray-500 text-center'}>Didn't receive any email?{'\n'} Please
                    check your
                    spam
                    folder.</Text>
            </View>

            {isVerified ? (
                <>
                    <Text className={'font-interBold text-xl text-green-400 text-center'}>Email Verified
                        Successfully</Text>
                    <Text className={'text-center'}>Redirecting...</Text>
                </>

            ) : (
                <>
                    <ActivityIndicator className={'my-5 items-center justify-center'}/>
                    <Text className={'text-center'}>Waiting for Verification...</Text>
                </>
            )}
        </View>
    )
}