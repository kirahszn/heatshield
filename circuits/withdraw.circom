pragma circom 2.1.6;

include "circomlib/circuits/poseidon.circom";

// "I know the secret behind one of the deposits in this tree, and I want the
// money to go to this recipient." Public: root, nullifierHash, recipient.
template Withdraw(levels) {
    signal input root;
    signal input nullifierHash;
    signal input recipient;

    signal input nullifier;
    signal input secret;
    signal input pathElements[levels];
    signal input pathIndices[levels]; // 0 = our node is on the left

    component nullifierHasher = Poseidon(1);
    nullifierHasher.inputs[0] <== nullifier;
    nullifierHasher.out === nullifierHash;

    component commitment = Poseidon(2);
    commitment.inputs[0] <== nullifier;
    commitment.inputs[1] <== secret;

    component hashers[levels];
    signal node[levels + 1];
    signal left[levels];
    signal right[levels];
    node[0] <== commitment.out;
    for (var i = 0; i < levels; i++) {
        pathIndices[i] * (1 - pathIndices[i]) === 0;
        left[i] <== node[i] + pathIndices[i] * (pathElements[i] - node[i]);
        right[i] <== pathElements[i] + node[i] - left[i];
        hashers[i] = Poseidon(2);
        hashers[i].inputs[0] <== left[i];
        hashers[i].inputs[1] <== right[i];
        node[i + 1] <== hashers[i].out;
    }
    node[levels] === root;

    // Ties the recipient into the constraint system.
    signal recipientSquare;
    recipientSquare <== recipient * recipient;
}

component main {public [root, nullifierHash, recipient]} = Withdraw(4);
